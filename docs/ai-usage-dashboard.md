# Bedly — AI Usage Dashboard & Metering

**Version:** 1.0
**Last updated:** 2026-04-18
**Owner:** Giuseppe Galati
**Audience:** Backend team
**Status:** Proposal — not yet implemented

This document specifies the full implementation plan for per-tenant AI metering and the internal "AI P&L per tenant" dashboard. It is the companion to `docs/ai-economics.md`, which covers the business case.

---

## 1. Goals

1. **Every single Anthropic call** is persisted with enough context to attribute cost to a single tenant.
2. **Every endpoint** that reaches Anthropic goes through one centralised wrapper — no direct `fetch(api.anthropic.com)` calls.
3. **Pre-flight quota checks** prevent out-of-plan usage before incurring cost.
4. **Cost visibility:** admin sees per-tenant AI P&L; tenant sees their own usage progress.
5. **Alerting:** Slack/email notifications when a tenant exceeds a cost threshold.
6. **Cache-hit-rate** is monitored per endpoint to catch prompt-cache regressions.

---

## 2. Database schema

### 2.1 Migration: `020_ai_usage.sql`

```sql
-- Every Anthropic API call produces one row.
create table public.ai_usage (
  id              bigserial primary key,
  user_id         uuid references auth.users(id) on delete set null,
  property_id     uuid references public.properties(id) on delete set null,
  endpoint        text not null,                    -- 'assistant' | 'concierge' | 'ai-reply' | 'ai-generate' | 'listing-generator' | 'translate' | ...
  model           text not null,                    -- 'claude-haiku-4-5' | 'claude-sonnet-4-6' | 'claude-opus-4-7'
  source          text not null default 'user',     -- 'user' | 'workflow' | 'cron' | 'guest'
  workflow_id     text,                             -- optional: id of the workflow/cron that triggered the call
  input_tokens    integer not null default 0,       -- non-cached input tokens
  cache_read_tokens    integer not null default 0,  -- cache hits
  cache_creation_tokens integer not null default 0, -- tokens that populated the cache
  output_tokens   integer not null default 0,
  cost_cents      integer not null default 0,       -- pre-computed cost in USD cents × 100 (for fractional precision)
  latency_ms      integer,
  status          text not null default 'success',  -- 'success' | 'error' | 'quota_exceeded' | 'timeout'
  error_code      text,
  request_id      text,                             -- Anthropic x-request-id header (for support tickets)
  created_at      timestamptz not null default now()
);

-- Heavy access patterns we optimise for:
create index ai_usage_tenant_month_idx on public.ai_usage (property_id, created_at desc);
create index ai_usage_user_month_idx on public.ai_usage (user_id, created_at desc);
create index ai_usage_endpoint_idx on public.ai_usage (endpoint, created_at desc);

-- RLS
alter table public.ai_usage enable row level security;

-- Tenants can only read their own rows.
create policy ai_usage_tenant_read on public.ai_usage
  for select using (
    property_id in (select id from public.properties where /* existing tenant check */ true)
  );

-- No direct inserts from the client. Only the service role writes.
create policy ai_usage_admin_write on public.ai_usage
  for insert with check (false);  -- service role bypasses RLS
```

### 2.2 Plan limits

A static config table (no per-tenant customisation at V1):

```sql
create table public.plan_limits (
  plan                  text primary key,  -- 'free' | 'pro' | 'business'
  monthly_call_quota    integer not null,
  monthly_cost_cap_cents integer,          -- optional hard cost cap
  allowed_models        text[] not null
);

insert into public.plan_limits values
  ('free',     20,    50,   array['claude-haiku-4-5']),
  ('pro',      1000,  null, array['claude-haiku-4-5', 'claude-sonnet-4-6']),
  ('business', 5000,  null, array['claude-haiku-4-5', 'claude-sonnet-4-6']);
```

---

## 3. The `withAIUsage()` server wrapper

**Every endpoint** that calls Anthropic must use this wrapper. Direct calls to the Anthropic SDK or `fetch()` are forbidden outside this file.

Location: `src/lib/ai/withAIUsage.ts`

```ts
import Anthropic from "@anthropic-ai/sdk";
import { createAdminClient } from "@/lib/supabase/admin";

type AIInvocationContext = {
  userId: string;
  propertyId: string | null;
  endpoint: string;                  // 'concierge' | 'assistant' | ...
  source?: "user" | "workflow" | "cron" | "guest";
  workflowId?: string;
  model: "claude-haiku-4-5" | "claude-sonnet-4-6";
  // ...standard Anthropic request shape...
  messages: Anthropic.MessageParam[];
  system?: string | Anthropic.TextBlockParam[];
  tools?: Anthropic.Tool[];
  max_tokens: number;
};

export async function withAIUsage(ctx: AIInvocationContext) {
  const db = createAdminClient();
  const tenantPlan = await getPlanForProperty(ctx.propertyId);
  const limits = await getPlanLimits(tenantPlan);

  // 1. Pre-flight quota check
  const currentUsage = await getMonthlyUsage(ctx.propertyId);
  if (currentUsage.calls >= limits.monthly_call_quota) {
    await logUsage(db, ctx, 0, 0, 0, 0, 0, "quota_exceeded");
    throw new QuotaExceededError();
  }
  if (!limits.allowed_models.includes(ctx.model)) {
    throw new ModelNotAllowedError();
  }

  // 2. Make the call
  const started = Date.now();
  const anthropic = new Anthropic();
  let response: Anthropic.Message;
  try {
    response = await anthropic.messages.create({
      model: ctx.model,
      max_tokens: ctx.max_tokens,
      messages: ctx.messages,
      system: ctx.system,
      tools: ctx.tools,
    });
  } catch (err) {
    await logUsage(db, ctx, 0, 0, 0, 0, 0, "error", errorCode(err));
    throw err;
  }
  const latency = Date.now() - started;

  // 3. Persist usage
  const usage = response.usage;
  const costCents = computeCost(ctx.model, usage);
  await logUsage(
    db, ctx,
    usage.input_tokens,
    usage.cache_read_input_tokens ?? 0,
    usage.cache_creation_input_tokens ?? 0,
    usage.output_tokens,
    costCents,
    "success",
    undefined,
    response.id,
    latency
  );

  return response;
}
```

### 3.1 Cost calculation

`computeCost()` is a pure function that stays close to the Anthropic pricing table. When Anthropic prices change, edit this file:

```ts
const PRICE_PER_MTOK = {
  "claude-haiku-4-5":  { inputFresh: 100,  inputCached: 10,   output: 500 },   // cents per 1M tokens
  "claude-sonnet-4-6": { inputFresh: 300,  inputCached: 30,   output: 1500 },
  "claude-opus-4-7":   { inputFresh: 1500, inputCached: 150,  output: 7500 },
};

function computeCost(model: string, u: Anthropic.Usage): number {
  const p = PRICE_PER_MTOK[model];
  return Math.round(
    (u.input_tokens          * p.inputFresh  / 1_000_000) +
    ((u.cache_read_input_tokens ?? 0)   * p.inputCached / 1_000_000) +
    ((u.cache_creation_input_tokens ?? 0) * p.inputFresh  / 1_000_000) +
    (u.output_tokens         * p.output      / 1_000_000)
  );
}
```

---

## 4. Admin dashboard — internal "AI P&L per tenant"

Location in app: `/admin/ai-usage` (admin-only, Bedly founders).

### 4.1 Queries

**4.1.a — P&L per tenant, current month:**

```sql
select
  p.id                                  as property_id,
  p.name                                as property_name,
  p.plan                                as plan,
  count(*)                              as total_calls,
  sum(u.input_tokens + u.cache_read_tokens + u.cache_creation_tokens + u.output_tokens) as total_tokens,
  sum(u.cost_cents)                     as total_cost_cents,
  avg(u.latency_ms)                     as avg_latency_ms,
  sum(u.cache_read_tokens)::float
    / nullif(sum(u.cache_read_tokens + u.cache_creation_tokens + u.input_tokens), 0) as cache_hit_ratio
from public.ai_usage u
join public.properties p on p.id = u.property_id
where u.created_at >= date_trunc('month', now())
  and u.status = 'success'
group by p.id, p.name, p.plan
order by total_cost_cents desc;
```

**4.1.b — Breakdown by endpoint:**

```sql
select
  u.endpoint,
  u.source,
  u.model,
  count(*)                 as calls,
  sum(u.cost_cents)        as cost_cents,
  avg(u.latency_ms)        as avg_latency
from public.ai_usage u
where u.created_at >= date_trunc('month', now())
group by u.endpoint, u.source, u.model
order by cost_cents desc;
```

**4.1.c — Cache hit rate trend (daily, last 30 days):**

```sql
select
  date_trunc('day', u.created_at)::date as day,
  u.endpoint,
  sum(u.cache_read_tokens)::float
    / nullif(sum(u.cache_read_tokens + u.cache_creation_tokens + u.input_tokens), 0) as cache_hit_ratio
from public.ai_usage u
where u.created_at >= now() - interval '30 days'
group by day, u.endpoint
order by day, u.endpoint;
```

### 4.2 UI layout

```
┌─────────────────────────────────────────────────────────────────┐
│  AI P&L — April 2026                      [Export CSV]  [Date ▾] │
├─────────────────────────────────────────────────────────────────┤
│  Total calls      Total cost         Avg / tenant     Margin     │
│  12,840           $64.20             $0.52            97.3 %     │
└─────────────────────────────────────────────────────────────────┘

┌──── Top 10 tenants by cost ────────────────────────────────────┐
│  Property           Plan      Calls    Cost    Cache hit  Trend │
│  Casa Galati        Business  4,820   $38.50   78 %       ▲     │
│  Villa Monti        Pro       2,140   $12.30   82 %       ━     │
│  ...                                                             │
└─────────────────────────────────────────────────────────────────┘

┌──── Breakdown by endpoint ─────────────────────────────────────┐
│  Endpoint           Model    Calls    Cost    Latency (p50)    │
│  concierge          Haiku    5,200    $15.60  820 ms           │
│  listing-generator  Sonnet   430      $22.10  3.1 s            │
│  ai-reply           Haiku    4,100    $12.30  650 ms           │
│  ...                                                             │
└─────────────────────────────────────────────────────────────────┘

┌──── Cache hit rate (30-day trend) ─────────────────────────────┐
│   [line chart per endpoint]                                    │
└─────────────────────────────────────────────────────────────────┘
```

### 4.3 Admin alerts

Implemented as a daily cron (`/api/cron/ai-cost-alerts`):

- Tenant month-to-date cost > $20 → Slack `#bedly-ai-alerts`: "Casa Galati at $22.40 MTD (day 12/30). Plan: Business."
- Tenant single-day cost > $5 → immediate Slack (possible runaway).
- Global cache-hit-rate drop > 20 % vs 7-day average → Slack + email.
- Any call with `status = 'error'` rate > 2 % over 1 hour → Slack.

---

## 5. Tenant-facing dashboard

Location in app: `/manager/settings/billing` (already exists — we add a new section).

### 5.1 What the customer sees

- Progress bar: **450 / 1,000** AI calls used this month.
- Breakdown card:
  - Manual: 320
  - Automations: 115
  - Guest concierge: 15
- Reset date: "Resets 1 May 2026".
- When > 80 % used: banner "You are close to your monthly limit. Upgrade to Business for 5× more."
- When 100 %: hard block (Free) or soft-overage banner (Pro/Business) — see §9 of ai-economics.md.

### 5.2 Query

```sql
select
  source,
  count(*) as calls
from public.ai_usage
where property_id = $1
  and status = 'success'
  and created_at >= date_trunc('month', now())
group by source;
```

---

## 6. Migration plan

1. **Week 1** — ship `ai_usage` table + `withAIUsage()` wrapper. Instrument all 5 existing AI endpoints. No quota enforcement yet (data collection phase).
2. **Week 2** — admin dashboard live; validate the data matches the Anthropic console billing within 2 %.
3. **Week 3** — tenant dashboard in `/manager/settings/billing`. Soft warnings only.
4. **Week 4** — enable pre-flight quota enforcement. Free tier hard block, Pro/Business soft overage.
5. **Week 5** — enable Slack alerts. Production-grade monitoring.
6. **Ongoing** — monthly review: compare forecast vs actual, adjust plan quotas if distribution drifts.

---

## 7. Non-goals / deferred

- **Stripe usage-based metering** — Bedly stays on fixed-price plans in V1; Stripe Meters integration is deferred until we have 12 months of production usage data.
- **Per-tenant model overrides** — all tenants on a given plan use the same model mix. Enterprise customisation is a future concern.
- **Multi-region cost accounting** — single `cost_cents` in USD; EUR conversion happens at invoice generation.
- **Historical repricing** — if Anthropic cuts prices, `cost_cents` on historical rows is not recomputed. The table is an audit log, not a dynamic bill.

---

## 8. Open questions for the backend team

- Do we write `ai_usage` rows synchronously (in the request path, adds ~20 ms) or enqueue to a background job (Postgres listen/notify or a Vercel queue)?
- Should `withAIUsage()` return the raw Anthropic response or a normalised shape? (Proposal: raw, minus `usage` which we surface separately.)
- How do we identify a "tenant" when a guest-facing endpoint (concierge) is called from the public guest guide? Derive `property_id` from `bookingId` server-side — **never** trust the client body. See the multi-tenant isolation Slack note.
- Where does the admin dashboard live? New `/admin` route segment with role-based middleware, or a separate Next.js app?
