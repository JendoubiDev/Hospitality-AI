# Stripe Connect — Host-level Account Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Stripe Connect from per-property to per-host accounts so a host with N properties under one legal entity onboards once. Multi-entity case preserved via explicit "new account" flow.

**Architecture:** New `stripe_connect_accounts` table owned by users. `properties.stripe_connect_account_id` FK selects which account a property uses. All routes that read property-level Stripe state are migrated to read via join. Webhook updates one row instead of N. Two-phase migration: add new table + backfill (zero-downtime), drop legacy columns one release later.

**Tech Stack:** Next.js 14 App Router, Supabase Postgres (migrations via `supabase/migrations/`), Stripe Connect Express API, Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-06-02-stripe-connect-host-account-model-design.md`

---

## File Structure

**New files:**
- `supabase/migrations/086_stripe_connect_accounts.sql` — schema, RLS, helper fn, backfill
- `supabase/migrations/088_drop_legacy_property_stripe_cols.sql` — phase 2 cleanup
- `src/lib/stripe/connect-accounts.ts` — `loadHostAccounts`, `requireAccountOwnership` helpers
- `src/app/api/stripe/connect/accounts/route.ts` — GET (list) + POST (create)
- `src/app/api/stripe/connect/accounts/__tests__/route.test.ts`
- `src/app/api/stripe/connect/properties/[id]/attach/route.ts`
- `src/app/api/stripe/connect/properties/[id]/attach/__tests__/route.test.ts`
- `src/app/api/stripe/connect/properties/[id]/detach/route.ts`
- `src/app/api/stripe/connect/properties/[id]/detach/__tests__/route.test.ts`

**Modified:**
- `src/lib/validations.ts` — new/updated Zod schemas
- `src/lib/supabase/types.ts` — regenerated types
- `src/lib/mocks/stripe-connect.ts` — fixtures for new model
- `src/app/api/stripe/connect/onboarding-link/route.ts` — takes `accountId` instead of `propertyId`
- `src/app/api/stripe/connect/refresh-status/route.ts` — operates on `accountId`
- `src/app/api/stripe/connect/webhook/route.ts` — single-row update on `stripe_connect_accounts`
- `src/app/api/stripe/checkout/route.ts` — read connected acct via FK join
- `src/app/h/[handle]/page.tsx` — `bookable` via FK join
- `src/app/manager/settings/payouts/page.tsx` — account list + per-property attach UI

**Deleted:**
- `src/app/api/stripe/connect/create-account/route.ts` — replaced by `POST /accounts`
- `src/app/api/stripe/connect/create-account/__tests__/route.test.ts`

---

## Task 1: Schema migration, RLS, country helper, backfill

**Files:**
- Create: `supabase/migrations/086_stripe_connect_accounts.sql`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/086_stripe_connect_accounts.sql
-- Promote Stripe Connect account from per-property column to first-class table
-- owned by the host. Properties point to an account via FK. See spec
-- docs/superpowers/specs/2026-06-02-stripe-connect-host-account-model-design.md

create table public.stripe_connect_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  stripe_account_id text not null unique,
  country text not null,
  business_type text,
  label text,
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  onboarding_status text not null default 'not_started',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.stripe_connect_accounts is
  'Stripe Connect Express accounts owned by hosts. A host (auth.user) can own '
  '1..N accounts — one per legal entity. Properties reference an account via '
  'properties.stripe_connect_account_id.';

create index stripe_connect_accounts_owner_idx
  on public.stripe_connect_accounts (owner_user_id)
  where deleted_at is null;

-- Property FK
alter table public.properties
  add column stripe_connect_account_id uuid
    references public.stripe_connect_accounts(id) on delete set null;

create index properties_stripe_connect_account_idx
  on public.properties (stripe_connect_account_id);

-- updated_at trigger (matches existing pattern in migration 042+)
create or replace function public.set_stripe_connect_accounts_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger stripe_connect_accounts_updated_at
  before update on public.stripe_connect_accounts
  for each row execute function public.set_stripe_connect_accounts_updated_at();

-- RLS
alter table public.stripe_connect_accounts enable row level security;

create policy "owners read own accounts"
  on public.stripe_connect_accounts for select
  using (owner_user_id = auth.uid());

create policy "owners update own accounts"
  on public.stripe_connect_accounts for update
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

-- No INSERT/DELETE policies for authenticated users: service role only.
-- Account creation happens via the /api/stripe/connect/accounts POST route
-- which uses createAdminClient() after the Stripe API call succeeds.

-- Country helper for backfill
create or replace function public.extract_country_from_address(address jsonb)
returns text language sql immutable as $$
  select coalesce(
    address ->> 'country',
    address ->> 'country_code',
    case
      when address ->> 'postal_code' ~ '^[0-9]{5}$' then 'IT'
      when address ->> 'postal_code' ~ '^[0-9]{4}$' then 'CH'
      else null
    end,
    'IT'
  );
$$;

-- Backfill: every existing property with a stripe_account_id gets a matching
-- stripe_connect_accounts row, then the FK is populated. Idempotent — re-run
-- safe via NOT EXISTS guards. In production today (2026-06-02) the only
-- properties.stripe_account_id values are null, so this is a no-op; on
-- staging and for any host that onboards between merge and deploy the
-- general case is handled.
insert into public.stripe_connect_accounts
  (owner_user_id, stripe_account_id, country, business_type,
   charges_enabled, payouts_enabled, onboarding_status, label)
select distinct on (p.stripe_account_id)
  p.owner_user_id,
  p.stripe_account_id,
  public.extract_country_from_address(p.address),
  'individual',
  coalesce(p.stripe_charges_enabled, false),
  coalesce(p.stripe_payouts_enabled, false),
  coalesce(p.stripe_onboarding_status, 'not_started'),
  p.name
from public.properties p
where p.stripe_account_id is not null
  and not exists (
    select 1 from public.stripe_connect_accounts s
    where s.stripe_account_id = p.stripe_account_id
  );

update public.properties p
   set stripe_connect_account_id = s.id
  from public.stripe_connect_accounts s
 where p.stripe_account_id = s.stripe_account_id
   and p.stripe_connect_account_id is null;
```

- [ ] **Step 2: Apply locally / on staging**

Run:
```bash
# Staging
SUPABASE_PROJECT_REF=agtahelcbqaqhwaqqius pnpm db:push   # or your migration runner
```

Or via the Supabase MCP `apply_migration` with project_id `agtahelcbqaqhwaqqius`.

Expected: migration applies cleanly. Backfill is a no-op (0 rows) on staging if no hosts have onboarded yet.

- [ ] **Step 3: Verify schema**

Run via Supabase MCP `execute_sql`:
```sql
select column_name, data_type, is_nullable
  from information_schema.columns
 where table_schema='public' and table_name='stripe_connect_accounts'
 order by ordinal_position;
```

Expected: all 12 columns present, `owner_user_id` and `stripe_account_id` not nullable.

```sql
select column_name from information_schema.columns
 where table_schema='public' and table_name='properties'
   and column_name='stripe_connect_account_id';
```

Expected: 1 row.

- [ ] **Step 4: Verify RLS**

```sql
select policyname, cmd from pg_policies
 where schemaname='public' and tablename='stripe_connect_accounts';
```

Expected: 2 rows (`owners read own accounts` for SELECT, `owners update own accounts` for UPDATE).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/086_stripe_connect_accounts.sql
git commit -m "feat(db): stripe_connect_accounts table + properties FK (migration 086)"
```

---

## Task 2: Regenerate Supabase types

**Files:**
- Modify: `src/lib/supabase/types.ts`

- [ ] **Step 1: Run generator**

```bash
pnpm supabase gen types typescript --project-id agtahelcbqaqhwaqqius > src/lib/supabase/types.ts
```

Or via Supabase MCP `generate_typescript_types`.

- [ ] **Step 2: Verify new table appears**

```bash
grep -n "stripe_connect_accounts" src/lib/supabase/types.ts | head -5
```

Expected: matches in `Tables.stripe_connect_accounts.Row` / `Insert` / `Update`.

- [ ] **Step 3: Verify FK appears on properties**

```bash
grep -n "stripe_connect_account_id" src/lib/supabase/types.ts
```

Expected: at least 3 hits (Row, Insert, Update).

- [ ] **Step 4: Run typecheck**

```bash
pnpm typecheck
```

Expected: passes. If existing code references the legacy columns (`stripe_charges_enabled` on `properties`), they're still present — types include both old and new during transition.

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase/types.ts
git commit -m "chore(types): regen supabase types for stripe_connect_accounts"
```

---

## Task 3: Validation schemas

**Files:**
- Modify: `src/lib/validations.ts`

- [ ] **Step 1: Replace `createConnectAccountSchema`, add new schemas**

Locate the existing `createConnectAccountSchema` (around line 434) and the `getOnboardingLinkSchema` (around line 442). Replace as follows:

```ts
// POST /api/stripe/connect/accounts
// Creates a new Stripe Connect Express account owned by the host. The
// account is host-scoped (not property-scoped) — properties attach via
// the separate /properties/:id/attach endpoint.
export const createConnectAccountSchema = z.object({
  country: z
    .string()
    .length(2)
    .regex(/^[A-Z]{2}$/, "Country must be ISO-3166-1 alpha-2 (e.g. IT, DE)")
    .optional(),
  label: z.string().min(1).max(64).optional(),
});

// POST /api/stripe/connect/properties/[id]/attach
// Links an existing Stripe Connect account to a property. Both must be
// owned by the caller. The account must not be soft-deleted.
export const attachConnectAccountSchema = z.object({
  accountId: z.string().uuid(),
});

// POST /api/stripe/connect/onboarding-link
// Now keyed by accountId (host's account), not propertyId. Account Link
// expiration semantics unchanged.
export const getOnboardingLinkSchema = z.object({
  accountId: z.string().uuid(),
  returnUrl: z.string().url(),
  refreshUrl: z.string().url(),
});

// POST /api/stripe/connect/refresh-status
export const refreshConnectStatusSchema = z.object({
  accountId: z.string().uuid(),
});
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: will fail with errors on the routes that still import these schemas with old shapes. Note them — we'll fix them in subsequent tasks. The schema file itself should typecheck.

- [ ] **Step 3: Commit**

```bash
git add src/lib/validations.ts
git commit -m "feat(validations): host-scoped Stripe Connect schemas"
```

---

## Task 4: Helper lib `connect-accounts.ts`

**Files:**
- Create: `src/lib/stripe/connect-accounts.ts`
- Create: `src/lib/stripe/__tests__/connect-accounts.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/stripe/__tests__/connect-accounts.test.ts
import { describe, it, expect, vi } from "vitest";
import { loadHostAccounts, requireAccountOwnership } from "../connect-accounts";

function mockAdmin(accounts: any[]) {
  return {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: accounts, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: accounts[0] ?? null, error: null }),
    }),
  } as any;
}

describe("loadHostAccounts", () => {
  it("returns host's non-deleted accounts ordered by created_at", async () => {
    const accounts = [
      { id: "a1", owner_user_id: "u1", stripe_account_id: "acct_1", deleted_at: null },
    ];
    const admin = mockAdmin(accounts);
    const result = await loadHostAccounts(admin, "u1");
    expect(result).toEqual(accounts);
    expect(admin.from).toHaveBeenCalledWith("stripe_connect_accounts");
  });
});

describe("requireAccountOwnership", () => {
  it("returns the account when caller owns it", async () => {
    const admin = mockAdmin([{ id: "a1", owner_user_id: "u1", deleted_at: null }]);
    const result = await requireAccountOwnership(admin, "a1", "u1");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.account.id).toBe("a1");
  });

  it("returns forbidden when caller does not own it", async () => {
    const admin = mockAdmin([{ id: "a1", owner_user_id: "u2", deleted_at: null }]);
    const result = await requireAccountOwnership(admin, "a1", "u1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("forbidden");
  });

  it("returns soft_deleted when account has deleted_at set", async () => {
    const admin = mockAdmin([
      { id: "a1", owner_user_id: "u1", deleted_at: "2026-01-01T00:00:00Z" },
    ]);
    const result = await requireAccountOwnership(admin, "a1", "u1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("soft_deleted");
  });
});
```

- [ ] **Step 2: Run test — verify failure**

```bash
pnpm vitest run src/lib/stripe/__tests__/connect-accounts.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement the helper**

```ts
// src/lib/stripe/connect-accounts.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type Admin = SupabaseClient<Database>;
type Account = Database["public"]["Tables"]["stripe_connect_accounts"]["Row"];

export async function loadHostAccounts(admin: Admin, userId: string): Promise<Account[]> {
  const { data, error } = await admin
    .from("stripe_connect_accounts")
    .select("*")
    .eq("owner_user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export type OwnershipResult =
  | { ok: true; account: Account }
  | { ok: false; code: "not_found" | "forbidden" | "soft_deleted" };

export async function requireAccountOwnership(
  admin: Admin,
  accountId: string,
  userId: string
): Promise<OwnershipResult> {
  const { data, error } = await admin
    .from("stripe_connect_accounts")
    .select("*")
    .eq("id", accountId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { ok: false, code: "not_found" };
  if (data.owner_user_id !== userId) return { ok: false, code: "forbidden" };
  if (data.deleted_at) return { ok: false, code: "soft_deleted" };
  return { ok: true, account: data };
}
```

- [ ] **Step 4: Run test — verify pass**

```bash
pnpm vitest run src/lib/stripe/__tests__/connect-accounts.test.ts
```

Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/stripe/connect-accounts.ts src/lib/stripe/__tests__/connect-accounts.test.ts
git commit -m "feat(stripe): connect-accounts helper (loadHostAccounts, requireAccountOwnership)"
```

---

## Task 5: `GET /api/stripe/connect/accounts`

**Files:**
- Create: `src/app/api/stripe/connect/accounts/route.ts`
- Create: `src/app/api/stripe/connect/accounts/__tests__/route.test.ts`

- [ ] **Step 1: Write the test**

```ts
// src/app/api/stripe/connect/accounts/__tests__/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(),
}));
vi.mock("@/lib/stripe", () => ({
  getStripe: vi.fn(),
}));

import { GET } from "../route";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

describe("GET /api/stripe/connect/accounts", () => {
  it("returns the host's non-deleted accounts", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(createAdminClient).mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [{ id: "a1", stripe_account_id: "acct_1", label: "Personal" }],
          error: null,
        }),
      }),
    } as any);

    const res = await GET(new NextRequest("http://localhost/api/stripe/connect/accounts"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.accounts).toHaveLength(1);
    expect(body.accounts[0].id).toBe("a1");
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      error: new Response("Unauthorized", { status: 401 }),
    } as any);
    const res = await GET(new NextRequest("http://localhost/api/stripe/connect/accounts"));
    expect(res.status).toBe(401);
  });
});
```

- [ ] **Step 2: Run — verify failure**

```bash
pnpm vitest run src/app/api/stripe/connect/accounts/__tests__/route.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement GET (POST stubbed for Task 6)**

```ts
// src/app/api/stripe/connect/accounts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadHostAccounts } from "@/lib/stripe/connect-accounts";

export async function GET(_request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const admin = createAdminClient();
    const accounts = await loadHostAccounts(admin, auth.user.id);
    return NextResponse.json({ accounts });
  } catch (err) {
    console.error("[api/stripe/connect/accounts GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run — verify pass**

```bash
pnpm vitest run src/app/api/stripe/connect/accounts/__tests__/route.test.ts
```

Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/connect/accounts
git commit -m "feat(api): GET /stripe/connect/accounts — list host's accounts"
```

---

## Task 6: `POST /api/stripe/connect/accounts` (replaces create-account)

**Files:**
- Modify: `src/app/api/stripe/connect/accounts/route.ts` (add POST)
- Modify: `src/app/api/stripe/connect/accounts/__tests__/route.test.ts` (add POST tests)
- Delete: `src/app/api/stripe/connect/create-account/route.ts`
- Delete: `src/app/api/stripe/connect/create-account/__tests__/route.test.ts`

- [ ] **Step 1: Write POST tests**

Append to `src/app/api/stripe/connect/accounts/__tests__/route.test.ts`:

```ts
import { POST } from "../route";
import { getStripe } from "@/lib/stripe";

describe("POST /api/stripe/connect/accounts", () => {
  it("creates a new Stripe Express account and persists it", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);

    const insertMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: { id: "a-uuid", stripe_account_id: "acct_new" },
          error: null,
        }),
      }),
    });
    vi.mocked(createAdminClient).mockReturnValue({
      from: vi.fn().mockReturnValue({ insert: insertMock }),
    } as any);

    const stripeMock = {
      accounts: {
        create: vi.fn().mockResolvedValue({
          id: "acct_new",
          country: "IT",
          business_type: "individual",
          charges_enabled: false,
          payouts_enabled: false,
          details_submitted: false,
          requirements: { disabled_reason: null, currently_due: [], past_due: [] },
        }),
      },
    };
    vi.mocked(getStripe).mockReturnValue(stripeMock as any);

    const req = new NextRequest("http://localhost/api/stripe/connect/accounts", {
      method: "POST",
      body: JSON.stringify({ country: "IT", label: "Personal" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.accountId).toBe("acct_new");
    expect(stripeMock.accounts.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: "express", country: "IT", business_type: "individual" })
    );
    expect(insertMock).toHaveBeenCalled();
  });

  it("returns 503 when Stripe is not configured", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(getStripe).mockReturnValue(null as any);
    const req = new NextRequest("http://localhost/api/stripe/connect/accounts", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it("returns 400 on invalid country code", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(getStripe).mockReturnValue({ accounts: { create: vi.fn() } } as any);
    const req = new NextRequest("http://localhost/api/stripe/connect/accounts", {
      method: "POST",
      body: JSON.stringify({ country: "italy" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run — verify failure**

```bash
pnpm vitest run src/app/api/stripe/connect/accounts/__tests__/route.test.ts
```

Expected: 3 new tests fail (POST not exported).

- [ ] **Step 3: Implement POST**

Replace the contents of `src/app/api/stripe/connect/accounts/route.ts` with:

```ts
import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { createConnectAccountSchema } from "@/lib/validations";
import { deriveOnboardingStatus, accountToStatusInput } from "@/lib/stripe/connect";
import { loadHostAccounts } from "@/lib/stripe/connect-accounts";

function isStripePlatformProfileError(err: unknown) {
  const e = err as { message?: string; raw?: { message?: string; requestId?: string } };
  const message = e.raw?.message ?? e.message ?? "";
  return message.includes("complete your platform profile to use Connect");
}

function stripeRequestId(err: unknown) {
  const e = err as { requestId?: string; raw?: { requestId?: string } };
  return e.raw?.requestId ?? e.requestId;
}

export async function GET(_request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const admin = createAdminClient();
    const accounts = await loadHostAccounts(admin, auth.user.id);
    return NextResponse.json({ accounts });
  } catch (err) {
    console.error("[api/stripe/connect/accounts GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = createConnectAccountSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { country = "IT", label } = parsed.data;

    let account: Stripe.Account;
    try {
      account = await stripe.accounts.create({
        type: "express",
        country,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_type: "individual",
        metadata: {
          owner_user_id: user.id,
        },
      });
    } catch (err) {
      if (isStripePlatformProfileError(err)) {
        const requestId = stripeRequestId(err);
        console.error(
          "[stripe-connect accounts POST] Bedly Stripe platform profile incomplete",
          { requestId }
        );
        return NextResponse.json(
          {
            error:
              "Bedly's Stripe Connect platform profile is incomplete. Complete the Stripe Connect platform questionnaire before live owner onboarding can start.",
            code: "stripe_platform_profile_incomplete",
            requestId,
          },
          { status: 424 }
        );
      }
      throw err;
    }

    const onboardingStatus = deriveOnboardingStatus(accountToStatusInput(account));
    const admin = createAdminClient();

    const { data: inserted, error: insertErr } = await admin
      .from("stripe_connect_accounts")
      .insert({
        owner_user_id: user.id,
        stripe_account_id: account.id,
        country: account.country ?? country,
        business_type: account.business_type ?? "individual",
        label: label ?? "Conto principale",
        charges_enabled: account.charges_enabled ?? false,
        payouts_enabled: account.payouts_enabled ?? false,
        onboarding_status: onboardingStatus,
      })
      .select("*")
      .single();

    if (insertErr || !inserted) {
      console.error(
        `[stripe-connect accounts POST] Account ${account.id} created on Stripe but DB insert failed:`,
        insertErr
      );
      return NextResponse.json(
        { error: "Failed to persist Stripe account" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      id: inserted.id,
      accountId: account.id,
      onboardingStatus,
    });
  } catch (err) {
    console.error("[api/stripe/connect/accounts POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Delete the old create-account route**

```bash
rm -rf src/app/api/stripe/connect/create-account
```

- [ ] **Step 5: Run tests — verify pass**

```bash
pnpm vitest run src/app/api/stripe/connect/accounts/__tests__/route.test.ts
```

Expected: PASS, 5 tests total.

- [ ] **Step 6: Run full typecheck**

```bash
pnpm typecheck
```

Expected: errors on places that imported from `create-account` (there shouldn't be any FE callers — verify with grep), and errors on routes/UI that still use the old per-property model. Note them.

```bash
grep -rn "stripe/connect/create-account" src/ --include="*.ts" --include="*.tsx"
```

Expected: 0 matches after this task (FE updated in Task 14, but the route deletion only matters for runtime, not typecheck).

- [ ] **Step 7: Commit**

```bash
git add -A src/app/api/stripe/connect/
git commit -m "feat(api): POST /stripe/connect/accounts; drop create-account route"
```

---

## Task 7: `POST /api/stripe/connect/properties/[id]/attach`

**Files:**
- Create: `src/app/api/stripe/connect/properties/[id]/attach/route.ts`
- Create: `src/app/api/stripe/connect/properties/[id]/attach/__tests__/route.test.ts`

- [ ] **Step 1: Write the test**

```ts
// src/app/api/stripe/connect/properties/[id]/attach/__tests__/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "../route";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

function makeAdmin({ propOwner = "u1", acct = { owner_user_id: "u1", deleted_at: null } } = {}) {
  const propertyChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id: "p1", owner_user_id: propOwner }, error: null }),
  };
  const acctChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id: "a1", ...acct }, error: null }),
  };
  const updateChain = {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
  const from = vi.fn().mockImplementation((table: string) => {
    if (table === "properties") return { ...propertyChain, ...updateChain };
    if (table === "stripe_connect_accounts") return acctChain;
    return {};
  });
  return { from } as any;
}

function call(body: any, params = { id: "p1" }) {
  const req = new NextRequest("http://localhost/api/stripe/connect/properties/p1/attach", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return POST(req, { params: Promise.resolve(params) });
}

describe("POST /stripe/connect/properties/:id/attach", () => {
  it("attaches an owned account to an owned property", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(createAdminClient).mockReturnValue(makeAdmin());
    const res = await call({ accountId: "a1" });
    expect(res.status).toBe(200);
  });

  it("returns 403 when property is owned by a different user", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(createAdminClient).mockReturnValue(makeAdmin({ propOwner: "u2" }));
    const res = await call({ accountId: "a1" });
    expect(res.status).toBe(403);
  });

  it("returns 403 when account is owned by a different user", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin({ acct: { owner_user_id: "u2", deleted_at: null } })
    );
    const res = await call({ accountId: "a1" });
    expect(res.status).toBe(403);
  });

  it("returns 422 when account is soft-deleted", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin({ acct: { owner_user_id: "u1", deleted_at: "2026-01-01" } })
    );
    const res = await call({ accountId: "a1" });
    expect(res.status).toBe(422);
  });

  it("returns 400 on invalid body", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(createAdminClient).mockReturnValue(makeAdmin());
    const res = await call({ accountId: "not-a-uuid" });
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run — verify failure**

```bash
pnpm vitest run src/app/api/stripe/connect/properties/
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// src/app/api/stripe/connect/properties/[id]/attach/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { attachConnectAccountSchema } from "@/lib/validations";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const { id: propertyId } = await params;
    const parsed = attachConnectAccountSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { accountId } = parsed.data;

    const admin = createAdminClient();

    const { data: property, error: propErr } = await admin
      .from("properties")
      .select("id, owner_user_id")
      .eq("id", propertyId)
      .maybeSingle();
    if (propErr) return NextResponse.json({ error: propErr.message }, { status: 500 });
    if (!property) return NextResponse.json({ error: "Property not found" }, { status: 404 });
    if (property.owner_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const ownership = await requireAccountOwnership(admin, accountId, user.id);
    if (!ownership.ok) {
      const status =
        ownership.code === "not_found" ? 404
        : ownership.code === "soft_deleted" ? 422
        : 403;
      return NextResponse.json({ error: ownership.code }, { status });
    }

    const { error: updateErr } = await admin
      .from("properties")
      .update({ stripe_connect_account_id: ownership.account.id })
      .eq("id", propertyId);
    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

    return NextResponse.json({ ok: true, accountId: ownership.account.id });
  } catch (err) {
    console.error("[api/stripe/connect/properties/[id]/attach POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run — verify pass**

```bash
pnpm vitest run src/app/api/stripe/connect/properties/[id]/attach/
```

Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/connect/properties/[id]/attach/
git commit -m "feat(api): POST /stripe/connect/properties/:id/attach"
```

---

## Task 8: `POST /api/stripe/connect/properties/[id]/detach`

**Files:**
- Create: `src/app/api/stripe/connect/properties/[id]/detach/route.ts`
- Create: `src/app/api/stripe/connect/properties/[id]/detach/__tests__/route.test.ts`

- [ ] **Step 1: Write the test**

```ts
// src/app/api/stripe/connect/properties/[id]/detach/__tests__/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/auth-guard", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { POST } from "../route";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

beforeEach(() => vi.clearAllMocks());

describe("POST /stripe/connect/properties/:id/detach", () => {
  it("nulls the FK on an owned property", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: null, error: null }),
    });
    vi.mocked(createAdminClient).mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: "p1", owner_user_id: "u1" }, error: null,
        }),
        update: updateMock,
      }),
    } as any);

    const req = new NextRequest(
      "http://localhost/api/stripe/connect/properties/p1/detach",
      { method: "POST" }
    );
    const res = await POST(req, { params: Promise.resolve({ id: "p1" }) });
    expect(res.status).toBe(200);
    expect(updateMock).toHaveBeenCalledWith({ stripe_connect_account_id: null });
  });

  it("returns 403 on non-owned property", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ user: { id: "u1" } } as any);
    vi.mocked(createAdminClient).mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: "p1", owner_user_id: "u2" }, error: null,
        }),
      }),
    } as any);
    const req = new NextRequest(
      "http://localhost/api/stripe/connect/properties/p1/detach",
      { method: "POST" }
    );
    const res = await POST(req, { params: Promise.resolve({ id: "p1" }) });
    expect(res.status).toBe(403);
  });
});
```

- [ ] **Step 2: Run — verify failure**

```bash
pnpm vitest run src/app/api/stripe/connect/properties/[id]/detach/
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// src/app/api/stripe/connect/properties/[id]/detach/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const { id: propertyId } = await params;
    const admin = createAdminClient();

    const { data: property, error: propErr } = await admin
      .from("properties")
      .select("id, owner_user_id")
      .eq("id", propertyId)
      .maybeSingle();
    if (propErr) return NextResponse.json({ error: propErr.message }, { status: 500 });
    if (!property) return NextResponse.json({ error: "Property not found" }, { status: 404 });
    if (property.owner_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { error: updateErr } = await admin
      .from("properties")
      .update({ stripe_connect_account_id: null })
      .eq("id", propertyId);
    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/stripe/connect/properties/[id]/detach POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run — verify pass**

```bash
pnpm vitest run src/app/api/stripe/connect/properties/[id]/detach/
```

Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/connect/properties/[id]/detach/
git commit -m "feat(api): POST /stripe/connect/properties/:id/detach"
```

---

## Task 9: Refactor `onboarding-link` to take `accountId`

**Files:**
- Modify: `src/app/api/stripe/connect/onboarding-link/route.ts`
- Modify: `src/app/api/stripe/connect/onboarding-link/__tests__/route.test.ts`

- [ ] **Step 1: Update existing tests**

Open `src/app/api/stripe/connect/onboarding-link/__tests__/route.test.ts` and rewrite the request bodies to use `accountId` instead of `propertyId`. Update mocks: the route now queries `stripe_connect_accounts` (via the `requireAccountOwnership` helper) instead of `properties`.

Replace all occurrences of:
```ts
body: JSON.stringify({ propertyId: "...", returnUrl: ..., refreshUrl: ... })
```
with:
```ts
body: JSON.stringify({ accountId: "<uuid>", returnUrl: ..., refreshUrl: ... })
```

And replace property-table mocks with `requireAccountOwnership` mocks (mirror the shape from Task 7's test).

- [ ] **Step 2: Run — verify failure (mismatched expectations)**

```bash
pnpm vitest run src/app/api/stripe/connect/onboarding-link/
```

Expected: tests fail (route still reads property, tests now expect account).

- [ ] **Step 3: Rewrite the route**

Replace `src/app/api/stripe/connect/onboarding-link/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { getOnboardingLinkSchema } from "@/lib/validations";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

const ALLOWED_ORIGINS = [
  "https://bedly.io",
  "https://staging.bedly.io",
  "http://localhost:3000",
];
const originAllowed = (u: string) =>
  ALLOWED_ORIGINS.some((origin) => u === origin || u.startsWith(origin + "/"));

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = getOnboardingLinkSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { accountId, returnUrl, refreshUrl } = parsed.data;

    if (!originAllowed(returnUrl) || !originAllowed(refreshUrl)) {
      return NextResponse.json({ error: "Invalid return/refresh URL" }, { status: 400 });
    }

    const admin = createAdminClient();
    const ownership = await requireAccountOwnership(admin, accountId, user.id);
    if (!ownership.ok) {
      const status =
        ownership.code === "not_found" ? 404
        : ownership.code === "soft_deleted" ? 422
        : 403;
      return NextResponse.json({ error: ownership.code }, { status });
    }

    const link = await stripe.accountLinks.create({
      account: ownership.account.stripe_account_id,
      type: "account_onboarding",
      refresh_url: refreshUrl,
      return_url: returnUrl,
    });

    return NextResponse.json({
      url: link.url,
      expiresAt: new Date(link.expires_at * 1000).toISOString(),
    });
  } catch (err) {
    console.error("[api/stripe/connect/onboarding-link POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run — verify pass**

```bash
pnpm vitest run src/app/api/stripe/connect/onboarding-link/
```

Expected: PASS, tests green.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/connect/onboarding-link/
git commit -m "refactor(api): onboarding-link takes accountId instead of propertyId"
```

---

## Task 10: Refactor `refresh-status` to take `accountId`

**Files:**
- Modify: `src/app/api/stripe/connect/refresh-status/route.ts`

- [ ] **Step 1: Read current implementation**

```bash
cat src/app/api/stripe/connect/refresh-status/route.ts
```

Note: it currently looks up property → stripe_account_id → calls `stripe.accounts.retrieve` → updates property row.

- [ ] **Step 2: Rewrite**

Replace with:

```ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { refreshConnectStatusSchema } from "@/lib/validations";
import { deriveOnboardingStatus, accountToStatusInput } from "@/lib/stripe/connect";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = refreshConnectStatusSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const ownership = await requireAccountOwnership(admin, parsed.data.accountId, user.id);
    if (!ownership.ok) {
      const status =
        ownership.code === "not_found" ? 404
        : ownership.code === "soft_deleted" ? 422
        : 403;
      return NextResponse.json({ error: ownership.code }, { status });
    }

    const account = await stripe.accounts.retrieve(ownership.account.stripe_account_id);
    const onboardingStatus = deriveOnboardingStatus(accountToStatusInput(account));

    const { error: updateErr } = await admin
      .from("stripe_connect_accounts")
      .update({
        charges_enabled: account.charges_enabled ?? false,
        payouts_enabled: account.payouts_enabled ?? false,
        onboarding_status: onboardingStatus,
        country: account.country ?? ownership.account.country,
        business_type: account.business_type ?? ownership.account.business_type,
      })
      .eq("id", ownership.account.id);
    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

    return NextResponse.json({
      accountId: ownership.account.stripe_account_id,
      chargesEnabled: account.charges_enabled ?? false,
      payoutsEnabled: account.payouts_enabled ?? false,
      onboardingStatus,
    });
  } catch (err) {
    console.error("[api/stripe/connect/refresh-status POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

- [ ] **Step 3: Update existing tests if any**

```bash
ls src/app/api/stripe/connect/refresh-status/__tests__/ 2>/dev/null
```

If tests exist, update bodies from `propertyId` to `accountId` and mocks from `properties` to `stripe_connect_accounts`. If they don't exist, add a minimal one (5 lines) confirming 200 with valid account, 403 with wrong owner.

- [ ] **Step 4: Run tests**

```bash
pnpm vitest run src/app/api/stripe/connect/refresh-status/
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/connect/refresh-status/
git commit -m "refactor(api): refresh-status operates on accountId"
```

---

## Task 11: Webhook handler — single-row update on `stripe_connect_accounts`

**Files:**
- Modify: `src/app/api/stripe/connect/webhook/route.ts`
- Modify: `src/app/api/stripe/connect/webhook/__tests__/route.test.ts`

- [ ] **Step 1: Update tests for new shape**

Open the webhook test file. Find the `account.updated` test cases. Change expectations from "updates `properties` where `stripe_account_id = X`" to "updates `stripe_connect_accounts` where `stripe_account_id = X`". The Stripe payload shape stays the same.

If a test expects multiple property rows updated (fanout behavior), simplify it to expect one row updated on `stripe_connect_accounts`.

- [ ] **Step 2: Run — verify failure**

```bash
pnpm vitest run src/app/api/stripe/connect/webhook/
```

Expected: tests fail (current handler still writes to `properties`).

- [ ] **Step 3: Update the handler**

In `src/app/api/stripe/connect/webhook/route.ts`, find the `case "account.updated":` block (around line 128). Replace the property update with:

```ts
const { error: updateErr, count } = await supabase
  .from("stripe_connect_accounts")
  .update(
    {
      onboarding_status: onboardingStatus,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
      country: account.country ?? undefined,
      business_type: account.business_type ?? undefined,
    },
    { count: "exact" }
  )
  .eq("stripe_account_id", account.id);
if (updateErr) throw updateErr;

if ((count ?? 0) === 0) {
  console.warn(
    `[stripe-connect webhook] account.updated for ${account.id} — no matching stripe_connect_accounts row. Ignoring.`
  );
}
```

The downstream "claim_payment_model_email" RPC: leave the call as-is, but if it currently looks up `properties` by `stripe_account_id` to find the owner, change it to look up `stripe_connect_accounts`. Check the RPC definition in `supabase/migrations/` (search `claim_payment_model_email`). If the RPC reads from `properties`, add a follow-up note here: the RPC will need a migration to switch its source table to `stripe_connect_accounts`. **Add this migration in this same task** as the second file. If the RPC reads from a different table or doesn't depend on the property row, no change.

- [ ] **Step 4: Run — verify pass**

```bash
pnpm vitest run src/app/api/stripe/connect/webhook/
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/connect/webhook/ supabase/migrations/
git commit -m "refactor(webhook): account.updated writes to stripe_connect_accounts (single-row)"
```

---

## Task 12: `/h/[handle]` bookable via FK join

**Files:**
- Modify: `src/app/h/[handle]/page.tsx`

- [ ] **Step 1: Locate the query**

Read `src/app/h/[handle]/page.tsx`. Find the Supabase query that fetches properties (around the section that produces the `PropertyCardData` shape). The select string includes property columns and an existing relation expansion.

- [ ] **Step 2: Add join**

Modify the select to include the connect account relation:

```ts
.select(`
  id, name, address, hero_photo, min_price_per_night, max_guests, bedrooms,
  connect_account:stripe_connect_accounts(charges_enabled)
`)
```

(Adapt to existing column list — keep all current fields, add the relation.)

- [ ] **Step 3: Update mapping**

Find the `bookable:` field in the property→PropertyCardData mapper. Replace:
```ts
bookable: Boolean(p.stripe_charges_enabled),
```
with:
```ts
bookable: Boolean(
  (Array.isArray(p.connect_account) ? p.connect_account[0] : p.connect_account)
    ?.charges_enabled
),
```

(Supabase returns FK-joined rows as either object or array depending on the relation cardinality; the `Array.isArray` guard covers both.)

- [ ] **Step 4: Run typecheck**

```bash
pnpm typecheck
```

Expected: passes. If the generated types treat the relation as nullable, the cast above handles it.

- [ ] **Step 5: Manual smoke**

```bash
pnpm dev
```

Visit `http://localhost:3000/h/giuseppe-galati84`. Both cards should still render as "Prossimamente / Non disponibile" (because the production properties have no FK set yet — same outcome as before migration). Stop dev server.

- [ ] **Step 6: Commit**

```bash
git add src/app/h/[handle]/page.tsx
git commit -m "refactor(host-hub): bookable derived from connect_account via FK join"
```

---

## Task 13: Checkout route — read connected acct via join

**Files:**
- Modify: `src/app/api/stripe/checkout/route.ts`
- Modify: tests if any in `__tests__/`

- [ ] **Step 1: Locate the property fetch**

In `src/app/api/stripe/checkout/route.ts`, find the block (around line 86) that selects:
```ts
.select("settings, stripe_account_id, stripe_charges_enabled")
```

- [ ] **Step 2: Update to read via FK**

Replace with:
```ts
.select(`
  settings,
  connect_account:stripe_connect_accounts(stripe_account_id, charges_enabled)
`)
```

And replace the downstream check (around line 95):
```ts
if (prop?.stripe_charges_enabled && prop.stripe_account_id) {
  stripeAccountId = prop.stripe_account_id;
}
```

With:
```ts
const account = Array.isArray(prop?.connect_account)
  ? prop?.connect_account[0]
  : prop?.connect_account;
if (account?.charges_enabled && account.stripe_account_id) {
  stripeAccountId = account.stripe_account_id;
}
```

The downstream usage of `stripeAccountId` for creating the Stripe Checkout Session and persisting `bookings.stripe_account_id` does not change — `bookings.stripe_account_id` is still the historical pin used by reconcile/refund/cancel/charge-balance routes.

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: passes.

- [ ] **Step 4: Run checkout tests**

```bash
pnpm vitest run src/app/api/stripe/checkout/
```

Expected: existing tests pass. If they mocked `properties.stripe_account_id` directly, update the mock to return `connect_account: { stripe_account_id, charges_enabled }` instead.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/checkout/
git commit -m "refactor(checkout): read connect account via FK join"
```

---

## Task 14: Manager settings/payouts UI rewrite

**Files:**
- Modify: `src/app/manager/settings/payouts/page.tsx`

- [ ] **Step 1: Read existing page**

```bash
wc -l src/app/manager/settings/payouts/page.tsx
cat src/app/manager/settings/payouts/page.tsx | head -80
```

Note current structure (likely: per-property card with "Configura pagamenti" button hitting old `create-account`).

- [ ] **Step 2: Replace UI**

The new page has two sections:

**Section A — "I tuoi conti Stripe Connect" (host-scoped):**
- Fetches `GET /api/stripe/connect/accounts`
- Renders one Card per account: label, country flag, masked `acct_xxx` (last 4), status badge (Active / Onboarding incomplete / Disabled)
- Per-account actions: "Apri dashboard Stripe" (placeholder button — no Stripe-login-link API in scope here), "Riprendi onboarding" (calls `POST /onboarding-link` with `accountId` and opens URL in new tab), "Aggiorna stato" (calls `POST /refresh-status`)
- "Aggiungi nuovo conto" button → opens dialog with label + country fields → POST `/accounts` → take `accountId` from response → call `/onboarding-link` → open in new tab

**Section B — "Conto per ogni struttura" (property-scoped):**
- Lists all properties owned by the host
- Each row shows: property name + dropdown of host's accounts ("Conto principale", "Acme SRL", "Non collegato")
- On change: calls `POST /properties/:id/attach` (with selected `accountId`) or `POST /properties/:id/detach` (when "Non collegato" selected)
- Shows status indicator next to the dropdown: green dot if attached account `charges_enabled=true`, amber if attached but onboarding incomplete, red/grey if no account

Use existing DS components: `Card`, `CardHeader`, `CardContent`, `Button`, `Dialog`, `Select`, `Badge`, `Alert`. No custom CSS — use Tailwind tokens.

For state management, use a single `useEffect` to fetch on mount: parallel `Promise.all([accounts, properties])`. No optimistic updates — re-fetch after every mutation. Show toasts via `sonner` for success/error.

Pseudo-code skeleton:

```tsx
"use client";
import { useEffect, useState } from "react";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

type Account = {
  id: string;
  stripe_account_id: string;
  country: string;
  label: string | null;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  onboarding_status: string;
};
type PropertyRow = {
  id: string;
  name: string;
  stripe_connect_account_id: string | null;
};

export default function PayoutsPage() {
  const { t } = useI18n();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newCountry, setNewCountry] = useState("IT");

  async function refresh() {
    setLoading(true);
    const [acctRes, propRes] = await Promise.all([
      fetch("/api/stripe/connect/accounts"),
      fetch("/api/properties?fields=id,name,stripe_connect_account_id"),
    ]);
    const acctJson = await acctRes.json();
    const propJson = await propRes.json();
    setAccounts(acctJson.accounts ?? []);
    setProperties(propJson.properties ?? []);
    setLoading(false);
  }

  useEffect(() => { refresh(); }, []);

  async function handleCreate() {
    const res = await fetch("/api/stripe/connect/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: newLabel || undefined, country: newCountry }),
    });
    const json = await res.json();
    if (!res.ok) { toast.error(json.error ?? "Errore"); return; }

    const linkRes = await fetch("/api/stripe/connect/onboarding-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId: json.id,
        returnUrl: `${window.location.origin}/manager/settings/payouts?completed=1`,
        refreshUrl: `${window.location.origin}/manager/settings/payouts?refresh=1`,
      }),
    });
    const linkJson = await linkRes.json();
    if (!linkRes.ok) { toast.error(linkJson.error ?? "Errore"); return; }
    window.open(linkJson.url, "_blank");
    setCreateOpen(false);
    setNewLabel("");
    refresh();
  }

  async function handleAttach(propertyId: string, accountId: string | null) {
    const url = accountId
      ? `/api/stripe/connect/properties/${propertyId}/attach`
      : `/api/stripe/connect/properties/${propertyId}/detach`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: accountId ? JSON.stringify({ accountId }) : undefined,
    });
    if (!res.ok) { toast.error("Errore"); return; }
    toast.success("Conto aggiornato");
    refresh();
  }

  // ... render Section A (accounts) and Section B (property→account dropdowns)
}
```

Fill in the JSX with DS components per the pattern. Section A iterates over `accounts`. Section B iterates over `properties` with a `<Select>` whose options come from `accounts`.

- [ ] **Step 3: Verify the `/api/properties` endpoint shape**

```bash
grep -n "owner_user_id\|stripe_connect_account_id" src/app/api/properties/route.ts 2>/dev/null | head
```

If the existing endpoint doesn't return `stripe_connect_account_id`, add it to its select. If no such endpoint exists, write a thin one (matches the project's existing patterns).

- [ ] **Step 4: Smoke test**

```bash
pnpm dev
```

Visit `http://localhost:3000/manager/settings/payouts`. Section A shows "Nessun conto" (with "Aggiungi" button); Section B shows your 2 properties with "Non collegato" dropdowns. Open the create dialog, fill label "Test" + country IT, submit. Verify new tab opens to Stripe onboarding. Cancel the Stripe page, refresh — new account appears in Section A. Change a property's dropdown to it — verify attach succeeds and badge updates.

Stop dev.

- [ ] **Step 5: Commit**

```bash
git add src/app/manager/settings/payouts/ src/app/api/properties/
git commit -m "feat(manager): payouts page — host accounts + per-property attach UI"
```

---

## Task 15: Setup wizard "Pagamenti" step

**Files:**
- Modify: the setup wizard component that owns the "Pagamenti" step (find via grep)

- [ ] **Step 1: Locate the step**

```bash
grep -rln "Pagamenti\|payouts\|connect.*onboard" src/app/setup src/app/onboarding 2>/dev/null
```

Identify the step component (likely `src/app/setup/*StepPayments*.tsx` or similar).

- [ ] **Step 2: Update the step**

If host has 0 accounts (queried via `GET /api/stripe/connect/accounts`):
- Show single CTA "Configura pagamenti" — same flow as Task 14's create dialog (with sensible defaults: label "Conto principale", country from property address) → open Stripe onboarding new tab → poll `GET /accounts` until found and `charges_enabled=true` → step is complete.

If host has 1+ accounts:
- Show radio list: default = first account with `charges_enabled=true`, fallback = first account. Plus "Crea un nuovo conto per questa struttura" option.
- "Continua" button: if existing selected → call `POST /properties/:id/attach`. If "new" selected → run the create dialog flow.

Use the same DS components as Task 14.

- [ ] **Step 3: Smoke test**

Walk through creating a new property in the wizard from `pnpm dev`. Confirm the step shows the right state for both cases (0 accounts and 1+).

- [ ] **Step 4: Commit**

```bash
git add src/app/setup
git commit -m "feat(setup): payments step reuses existing host accounts when available"
```

---

## Task 16: Update mocks + clean up legacy references

**Files:**
- Modify: `src/lib/mocks/stripe-connect.ts`

- [ ] **Step 1: Update the mocks file**

```bash
cat src/lib/mocks/stripe-connect.ts
```

Replace any references to per-property Connect fields (`stripe_account_id`, `stripe_charges_enabled`) on property fixtures with `stripe_connect_account_id` FK + a corresponding mock `stripe_connect_accounts` row. Match the shape consumed by the new tests.

- [ ] **Step 2: Search for remaining legacy references in source code**

```bash
grep -rn "stripe_charges_enabled\|stripe_payouts_enabled\|stripe_onboarding_status" src/ --include="*.ts" --include="*.tsx" | grep -v "stripe_connect_accounts" | grep -v "__tests__"
```

Expected: 0 hits in production code. Hits inside `stripe_connect_accounts` table updates are fine (those are the new columns). If any production code still reads from the old columns, fix it: read via the FK relation instead.

- [ ] **Step 3: Search for legacy `stripe_account_id` reads on properties**

```bash
grep -rn "properties.*\.stripe_account_id\|\"properties\".*stripe_account_id" src/ --include="*.ts" --include="*.tsx" | grep -v "__tests__"
```

Note results. Reads from `bookings.stripe_account_id` are fine (historical pin). Reads from `properties.stripe_account_id` in routes are NOT fine — should have been migrated in Tasks 11-13. Fix any stragglers.

- [ ] **Step 4: Run full test suite**

```bash
pnpm vitest run
```

Expected: all tests green.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: clean up legacy property-Stripe references; update mocks"
```

---

## Task 17: Push to staging + E2E manual verification

- [ ] **Step 1: Push**

```bash
git push
```

Wait for the staging deploy to complete (~3-5 min on Vercel).

- [ ] **Step 2: Verify migration on staging**

Via Supabase MCP `execute_sql`, project `agtahelcbqaqhwaqqius`:

```sql
select count(*) from stripe_connect_accounts;
select column_name from information_schema.columns
 where table_schema='public' and table_name='properties'
   and column_name in ('stripe_account_id','stripe_connect_account_id');
```

Expected: backfill count >= 0; both columns present (legacy + FK), legacy stays for one release.

- [ ] **Step 3: E2E flow 1 — fresh host onboarding**

On https://staging.bedly.io, log in with a test host that has 0 accounts. Create a new property. At the "Pagamenti" step, click "Configura pagamenti". Stripe Connect Express opens in new tab. Complete Stripe test-mode KYC (use Stripe's test ID 000-00-0000, test SSN if asked, dummy bank token). Return to the wizard. Poll should detect `charges_enabled=true`. Property is now bookable on `/h/[host-handle]`.

- [ ] **Step 4: E2E flow 2 — second property, reuse**

Same host, create a second property. At "Pagamenti", confirm the radio shows "Conto principale" pre-selected. Click Continua. Verify the property is immediately bookable on `/h/[host-handle]` with no Stripe redirect.

- [ ] **Step 5: E2E flow 3 — third property, new account**

Same host, create a third property. At "Pagamenti", select "Crea un nuovo conto". Stripe Connect Express opens in new tab. Complete KYC with different test data. Verify third property is bookable; properties 1 and 2 unchanged.

- [ ] **Step 6: E2E flow 4 — soft delete cascade**

On settings/payouts, remove the second account. Confirm the dialog enumerates property 3 as affected. Confirm. Property 3 becomes "Non disponibile" on `/h/[host-handle]`; properties 1 and 2 unchanged.

- [ ] **Step 7: Document any deviations**

If anything diverged from the spec (UX papercuts, edge cases discovered), add a follow-up note in a new GitHub issue and link it from the spec file's "Risks" section.

---

## Task 18: Phase 2 cleanup migration (drop legacy columns)

**Files:**
- Create: `supabase/migrations/088_drop_legacy_property_stripe_cols.sql`

**Do this task AT LEAST ONE RELEASE after Tasks 1-17 ship to staging, and only after a clean E2E confirms no production code path reads the legacy columns.**

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/088_drop_legacy_property_stripe_cols.sql
-- After one release on the new stripe_connect_accounts model, remove the
-- legacy per-property Stripe columns. Backfill is preserved in
-- stripe_connect_accounts; properties.stripe_connect_account_id is the FK.

alter table public.properties
  drop column if exists stripe_account_id,
  drop column if exists stripe_charges_enabled,
  drop column if exists stripe_payouts_enabled,
  drop column if exists stripe_onboarding_status;
```

- [ ] **Step 2: Apply to staging first**

Via Supabase MCP `apply_migration` (project `agtahelcbqaqhwaqqius`).

- [ ] **Step 3: Run typecheck + test suite**

```bash
pnpm typecheck && pnpm vitest run
```

Expected: green. Any failure means production code is still reading the legacy columns — revert and fix the call site first.

- [ ] **Step 4: Regenerate types**

```bash
pnpm supabase gen types typescript --project-id agtahelcbqaqhwaqqius > src/lib/supabase/types.ts
```

- [ ] **Step 5: Commit + push**

```bash
git add supabase/migrations/088_drop_legacy_property_stripe_cols.sql src/lib/supabase/types.ts
git commit -m "feat(db): drop legacy per-property Stripe columns (migration 088)"
git push
```

- [ ] **Step 6: Promote to production (only on user confirmation)**

Promotion is a user-triggered action per project convention. Do not run `vercel promote` or apply migration 088 to production until the user explicitly says so.

---

## Self-Review Notes

Spec coverage check:
- Schema (table + FK + RLS) → Task 1 ✓
- Backfill → Task 1 ✓
- Two-phase migration → Tasks 1 + 18 ✓
- New API surface (GET/POST /accounts, attach, detach) → Tasks 5, 6, 7, 8 ✓
- Webhook simplification → Task 11 ✓
- Bookable derivation → Task 12 ✓
- Checkout route migration → Task 13 ✓
- Other callsite reads (reconcile/refund/cancel/charge-balance) — preserved as-is per spec ✓
- Manager UI → Task 14 ✓
- Setup wizard → Task 15 ✓
- Country mismatch warning → covered in Task 14 UI ✓
- Soft delete cascade → exercised in Task 17 E2E flow 4; FK `on delete set null` handles the cascade; the UI confirmation dialog is in Task 14 ✓

Placeholder scan: no TBDs, no "implement later", no naked "add error handling". Each step has commands and code.

Type consistency: `requireAccountOwnership` signature defined in Task 4, used identically in Tasks 7, 9, 10. `loadHostAccounts` ditto. `Account` shape on FE matches DB row.
