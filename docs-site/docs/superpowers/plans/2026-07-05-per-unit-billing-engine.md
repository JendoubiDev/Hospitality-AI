# Per-unit Billing Engine (dormant) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the priced-but-unwired revenue model (`computePrice`) into a real Stripe quantity-based billing engine, built end-to-end but **dormant** — flag-gated (`NEW_BILLING_ENABLED`) and `billing_model`-gated so production behaves byte-for-byte as today until go-live.

**Architecture:** Additive only. A new `properties.billing_model` column (`legacy` default) plus a `NEW_BILLING_ENABLED` env flag select the new path; every existing code path is untouched when both are off/legacy. A pure `composeSubscriptionItems` module maps (properties, units) → Stripe line items; a `findOrCreatePerUnitPrices` helper mints the three recurring Prices (base €19 / additional-property €10 / per-unit €8); `effectivePlanConfig` gives `per_unit` Pro the full feature set + 5-property/30-unit limits while leaving `legacy` rows on today's config.

**Tech Stack:** Next.js App Router, TypeScript, Stripe Node SDK, Supabase (admin client), Vitest + @testing-library/react. Spec: `docs/superpowers/specs/2026-07-05-per-unit-billing-engine-design.md`.

**Acceptance bar (every task must preserve it):** with `NEW_BILLING_ENABLED` unset and a property `billing_model='legacy'`, all plan/feature/limit resolution, checkout, webhook, and portal behave identically to `main`.

**Commands:** run a single test file with `npx vitest run <path>`; typecheck with `npx tsc --noEmit`; lint touched files with `npx eslint <paths>`.

---

## File structure

| File | Responsibility | Task |
|---|---|---|
| `supabase/migrations/NNN_billing_model_and_price_lock.sql` | Add `billing_model` + `price_locked_until` columns | 1 |
| `src/lib/plans/subscription-items.ts` (+ `__tests__`) | Pure: (properties, units) → subscription line items | 2 |
| `src/lib/stripe/plans.ts` (extend) (+ `__tests__`) | `findOrCreatePerUnitPrices` — mint the 3 recurring Prices | 3 |
| `src/lib/plans/config.ts` (extend) (+ `__tests__`) | `effectivePlanConfig(plan, billingModel)` | 4 |
| `src/lib/plans/server.ts` (modify) (+ `__tests__`) | Resolvers consume `billing_model` via effective config | 5 |
| `src/app/api/stripe/subscribe/route.ts` (modify) | New-model checkout branch behind the flag | 6 |
| `src/app/api/stripe/webhook/route.ts` (modify) | Persist `billing_model` from subscription metadata | 7 |
| `src/lib/stripe/sync-quantity.ts` (+ `__tests__`) | `syncSubscriptionQuantity(ownerUserId)` — proration on CRUD | 8 |
| `src/app/api/stripe/quote/route.ts` + `src/components/manager/AddUnitConfirm.tsx` (+ tests) | Confirm-cost quote + dialog (inert for legacy) | 9 |
| `src/lib/plans/context.tsx` (modify) | Client mirror of effective config | 10 |

> **Task 1 migration number:** run `ls supabase/migrations | tail -1` and use the next free 3-digit number. This plan writes `NNN` — replace it with the real number in both the filename and any reference.

---

### Task 1: Migration — `billing_model` + `price_locked_until` columns

**Files:**
- Create: `supabase/migrations/NNN_billing_model_and_price_lock.sql`

- [ ] **Step 1: Determine the next migration number**

Run: `ls supabase/migrations | tail -3`
Take the highest 3-digit prefix + 1. Use it as `NNN` below and in the filename.

- [ ] **Step 2: Write the migration (idempotent, additive)**

```sql
-- Phase 3: dormant per-unit billing engine.
-- billing_model discriminates which pricing model a property is billed under.
-- Default 'legacy' → every existing row keeps today's fixed-plan behaviour.
-- price_locked_until is the grandfathering marker: added now, populated at launch.
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS billing_model text NOT NULL DEFAULT 'legacy';

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS price_locked_until timestamptz;

-- Guardrail: only the two known values are valid.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'properties_billing_model_check'
  ) THEN
    ALTER TABLE properties
      ADD CONSTRAINT properties_billing_model_check
      CHECK (billing_model IN ('legacy', 'per_unit'));
  END IF;
END$$;
```

- [ ] **Step 3: Apply to staging via Supabase MCP**

Apply with `apply_migration` against staging ref `agtahelcbqaqhwaqqius` (records the migration). Do NOT apply to production here — production is applied at promote-time per the migration process. Because the columns are additive with safe defaults, applying early is harmless.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/NNN_billing_model_and_price_lock.sql
git commit -m "feat(billing): migration — billing_model + price_locked_until (dormant)"
```

---

### Task 2: `composeSubscriptionItems` pure module

**Files:**
- Create: `src/lib/plans/subscription-items.ts`
- Test: `src/lib/plans/__tests__/subscription-items.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from "vitest";
import { composeSubscriptionItems } from "../subscription-items";

describe("composeSubscriptionItems", () => {
  it("single property, 3 units → base + per_unit(3), no additional-property line", () => {
    const r = composeSubscriptionItems({ properties: 1, units: 3 });
    expect(r.requiresEnterprise).toBe(false);
    expect(r.monthly).toBe(43); // 19 + 3×8, mirrors computePrice
    expect(r.items).toEqual([
      { priceKind: "base_first_property", quantity: 1 },
      { priceKind: "per_unit", quantity: 3 },
    ]);
  });

  it("2 properties, 10 units → base + additional_property(1) + per_unit(10)", () => {
    const r = composeSubscriptionItems({ properties: 2, units: 10 });
    expect(r.monthly).toBe(109); // 19 + 10 + 10×8
    expect(r.items).toEqual([
      { priceKind: "base_first_property", quantity: 1 },
      { priceKind: "additional_property", quantity: 1 },
      { priceKind: "per_unit", quantity: 10 },
    ]);
  });

  it("omits per_unit line when units is 0", () => {
    const r = composeSubscriptionItems({ properties: 1, units: 0 });
    expect(r.items).toEqual([{ priceKind: "base_first_property", quantity: 1 }]);
  });

  it("above the ceiling → requiresEnterprise, no items", () => {
    const r = composeSubscriptionItems({ properties: 6, units: 3 });
    expect(r.requiresEnterprise).toBe(true);
    expect(r.items).toEqual([]);
  });

  it("clamps and floors bad input (0 properties, negative units)", () => {
    const r = composeSubscriptionItems({ properties: 0, units: -5 });
    expect(r.items).toEqual([{ priceKind: "base_first_property", quantity: 1 }]);
    expect(r.monthly).toBe(19);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/plans/__tests__/subscription-items.test.ts`
Expected: FAIL — "Cannot find module '../subscription-items'".

- [ ] **Step 3: Write the implementation**

```typescript
// Pure mapping from a host's size to Stripe subscription line items.
// Stays consistent with computePrice (same REVENUE_MODEL constants); the
// heart of the dormant per-unit billing engine. Price-ID resolution happens
// at the call boundary (findOrCreatePerUnitPrices) — this module is pure.
import { computePrice, type BillingCurrency } from "./revenue-model";

export type PriceKind = "base_first_property" | "additional_property" | "per_unit";

export interface SubscriptionItem {
  priceKind: PriceKind;
  quantity: number;
}

export interface ComposeInput {
  properties: number;
  units: number;
  currency?: BillingCurrency;
}

export interface ComposeResult {
  requiresEnterprise: boolean;
  items: SubscriptionItem[];
  /** Monthly total (whole currency units), from computePrice — for confirm-cost display. */
  monthly: number;
  currency: BillingCurrency;
}

export function composeSubscriptionItems(input: ComposeInput): ComposeResult {
  const price = computePrice(input);
  const properties = Math.max(1, Math.floor(input.properties));
  const units = Math.max(0, Math.floor(input.units));

  if (price.requiresEnterprise) {
    return { requiresEnterprise: true, items: [], monthly: price.monthly, currency: price.currency };
  }

  const items: SubscriptionItem[] = [{ priceKind: "base_first_property", quantity: 1 }];
  if (properties - 1 > 0) {
    items.push({ priceKind: "additional_property", quantity: properties - 1 });
  }
  if (units > 0) {
    items.push({ priceKind: "per_unit", quantity: units });
  }

  return { requiresEnterprise: false, items, monthly: price.monthly, currency: price.currency };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/plans/__tests__/subscription-items.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/plans/subscription-items.ts src/lib/plans/__tests__/subscription-items.test.ts
git commit -m "feat(billing): composeSubscriptionItems pure module + tests"
```

---

### Task 3: `findOrCreatePerUnitPrices` Stripe helper

**Files:**
- Modify: `src/lib/stripe/plans.ts` (append)
- Test: `src/lib/stripe/__tests__/per-unit-prices.test.ts`

- [ ] **Step 1: Write the failing test (Stripe fully mocked — no network)**

```typescript
import { describe, expect, it, vi } from "vitest";
import { PER_UNIT_CATALOG, findOrCreatePerUnitPrices } from "../plans";

function makeStripeMock() {
  const products = { data: [] as any[] };
  const prices = { data: [] as any[] };
  return {
    products: {
      list: vi.fn(async () => products),
      create: vi.fn(async (args: any) => {
        const p = { id: `prod_${products.data.length}`, ...args };
        products.data.push(p);
        return p;
      }),
    },
    prices: {
      list: vi.fn(async () => prices),
      create: vi.fn(async (args: any) => {
        const p = { id: `price_${prices.data.length}`, ...args };
        prices.data.push(p);
        return p;
      }),
    },
  } as any;
}

describe("findOrCreatePerUnitPrices", () => {
  it("mints the three recurring prices with correct amounts (monthly EUR)", async () => {
    const stripe = makeStripeMock();
    const r = await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "eur" });
    expect(r.base_first_property.unit_amount).toBe(1900);
    expect(r.additional_property.unit_amount).toBe(1000);
    expect(r.per_unit.unit_amount).toBe(800);
    expect(r.base_first_property.recurring.interval).toBe("month");
    expect(r.base_first_property.currency).toBe("eur");
  });

  it("annual amounts are ×10 the monthly", async () => {
    const stripe = makeStripeMock();
    const r = await findOrCreatePerUnitPrices(stripe, { interval: "year", currency: "eur" });
    expect(r.base_first_property.unit_amount).toBe(19000);
    expect(r.per_unit.unit_amount).toBe(8000);
    expect(r.base_first_property.recurring.interval).toBe("year");
  });

  it("is idempotent — a second call creates no new prices", async () => {
    const stripe = makeStripeMock();
    await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "eur" });
    const createsAfterFirst = stripe.prices.create.mock.calls.length;
    await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "eur" });
    expect(stripe.prices.create.mock.calls.length).toBe(createsAfterFirst);
    expect(stripe.products.create.mock.calls.length).toBe(1);
  });

  it("CHF uses the same numbers, different currency", async () => {
    const stripe = makeStripeMock();
    const r = await findOrCreatePerUnitPrices(stripe, { interval: "month", currency: "chf" });
    expect(r.per_unit.unit_amount).toBe(800);
    expect(r.per_unit.currency).toBe("chf");
  });

  it("PER_UNIT_CATALOG matches the revenue model", () => {
    expect(PER_UNIT_CATALOG.base_first_property.month).toBe(1900);
    expect(PER_UNIT_CATALOG.additional_property.month).toBe(1000);
    expect(PER_UNIT_CATALOG.per_unit.month).toBe(800);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/stripe/__tests__/per-unit-prices.test.ts`
Expected: FAIL — `findOrCreatePerUnitPrices` / `PER_UNIT_CATALOG` not exported.

- [ ] **Step 3: Append the implementation to `src/lib/stripe/plans.ts`**

```typescript
// ─────────────────────────────────────────────────────────────
// Phase 3: per-unit ("Bedly Pro (per-unit)") prices. Three recurring
// Prices under one Product; quantities carry the size. Amounts in cents;
// annual = monthly × 10 (REVENUE_MODEL.annualMonthsCharged). Same numbers
// in CHF. Idempotent on product metadata + per-price metadata.
export type PerUnitPriceKind = "base_first_property" | "additional_property" | "per_unit";
export type PerUnitCurrency = "eur" | "chf";

export const PER_UNIT_CATALOG: Record<PerUnitPriceKind, { month: number; year: number }> = {
  base_first_property: { month: 1900, year: 19000 },
  additional_property: { month: 1000, year: 10000 },
  per_unit: { month: 800, year: 8000 },
};

const PER_UNIT_PRODUCT_KEY = "pro_per_unit";

async function findOrCreatePerUnitProduct(stripe: Stripe): Promise<Stripe.Product> {
  const products = await stripe.products.list({ limit: 100 });
  const existing = products.data.find((p) => p.metadata.bedly_product === PER_UNIT_PRODUCT_KEY);
  if (existing) return existing;
  return stripe.products.create({
    name: "Bedly Pro (per-unit)",
    description: "Base + per-property + per-unit pricing. Everything included, 0% booking fees.",
    metadata: { bedly_product: PER_UNIT_PRODUCT_KEY },
  });
}

export async function findOrCreatePerUnitPrices(
  stripe: Stripe,
  { interval, currency }: { interval: StripeInterval; currency: PerUnitCurrency },
): Promise<Record<PerUnitPriceKind, Stripe.Price>> {
  const product = await findOrCreatePerUnitProduct(stripe);
  const existing = await stripe.prices.list({ product: product.id, active: true, limit: 100 });

  const resolve = async (kind: PerUnitPriceKind): Promise<Stripe.Price> => {
    const amount = PER_UNIT_CATALOG[kind][interval === "year" ? "year" : "month"];
    const found = existing.data.find(
      (p) =>
        p.metadata.bedly_price_kind === kind &&
        p.unit_amount === amount &&
        p.currency === currency &&
        p.recurring?.interval === interval,
    );
    if (found) return found;
    return stripe.prices.create({
      product: product.id,
      unit_amount: amount,
      currency,
      recurring: { interval },
      metadata: { bedly_price_kind: kind },
    });
  };

  return {
    base_first_property: await resolve("base_first_property"),
    additional_property: await resolve("additional_property"),
    per_unit: await resolve("per_unit"),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/stripe/__tests__/per-unit-prices.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/stripe/plans.ts src/lib/stripe/__tests__/per-unit-prices.test.ts
git commit -m "feat(billing): findOrCreatePerUnitPrices + PER_UNIT_CATALOG"
```

---

### Task 4: `effectivePlanConfig` — the resolver branch source of truth

**Files:**
- Modify: `src/lib/plans/config.ts` (append; do NOT change existing exports)
- Test: `src/lib/plans/__tests__/effective-config.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from "vitest";
import { effectivePlanConfig, PLAN_FEATURES, PLAN_LIMITS } from "../config";

describe("effectivePlanConfig", () => {
  it("legacy pro is byte-for-byte today's pro config", () => {
    const c = effectivePlanConfig("pro", "legacy");
    expect(c.features).toEqual(PLAN_FEATURES.pro);
    expect(c.limits).toEqual(PLAN_LIMITS.pro);
  });

  it("per_unit pro unlocks the full (business) feature set", () => {
    const c = effectivePlanConfig("pro", "per_unit");
    expect(c.features).toEqual(PLAN_FEATURES.business);
    expect(c.features).toContain("ai_concierge");
    expect(c.features).toContain("multi_property");
  });

  it("per_unit pro limits are 5 properties / 30 units, unlimited bookings", () => {
    const c = effectivePlanConfig("pro", "per_unit");
    expect(c.limits.maxProperties).toBe(5);
    expect(c.limits.maxRooms).toBe(30);
    expect(c.limits.maxBookingsPerMonth).toBe(Infinity);
  });

  it("free is unchanged regardless of billing_model (dormancy fence)", () => {
    expect(effectivePlanConfig("free", "legacy")).toEqual({
      features: PLAN_FEATURES.free,
      limits: PLAN_LIMITS.free,
    });
    expect(effectivePlanConfig("free", "per_unit")).toEqual({
      features: PLAN_FEATURES.free,
      limits: PLAN_LIMITS.free,
    });
  });

  it("only pro+per_unit takes the branch; business/enterprise fall through", () => {
    expect(effectivePlanConfig("business", "per_unit").limits).toEqual(PLAN_LIMITS.business);
    expect(effectivePlanConfig("enterprise", "per_unit").features).toEqual(PLAN_FEATURES.enterprise);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/plans/__tests__/effective-config.test.ts`
Expected: FAIL — `effectivePlanConfig` not exported.

- [ ] **Step 3: Append to `src/lib/plans/config.ts`**

```typescript
export type BillingModel = "legacy" | "per_unit";

export interface PlanConfig {
  features: Feature[];
  limits: { maxRooms: number; maxProperties: number; maxBookingsPerMonth: number; maxExtras: number };
}

// per_unit Pro limits: the self-service ceiling (Enterprise above these).
export const PER_UNIT_PRO_LIMITS = {
  maxRooms: 30,
  maxProperties: 5,
  maxBookingsPerMonth: Infinity,
  maxExtras: Infinity,
} as const;

/**
 * Effective feature/limit config for a property, given its billing model.
 * `per_unit` Pro = everything (the business feature set — no paywall) + the
 * 5-property / 30-unit ceiling. Every other (plan, billingModel) pair returns
 * today's static config unchanged — this is what keeps the engine dormant.
 */
export function effectivePlanConfig(plan: Plan, billingModel: BillingModel): PlanConfig {
  if (plan === "pro" && billingModel === "per_unit") {
    return { features: PLAN_FEATURES.business, limits: { ...PER_UNIT_PRO_LIMITS } };
  }
  return { features: PLAN_FEATURES[plan], limits: PLAN_LIMITS[plan] };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/plans/__tests__/effective-config.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/plans/config.ts src/lib/plans/__tests__/effective-config.test.ts
git commit -m "feat(billing): effectivePlanConfig — per_unit Pro = full config"
```

---

### Task 5: Wire `billing_model` into the server resolvers

**Files:**
- Modify: `src/lib/plans/server.ts`
- Test: `src/lib/plans/__tests__/server-resolver.test.ts`

**Approach:** `getPlanForProperty` also reads `billing_model` and returns `{ plan, billingModel }`. `requireFeature` / `requireFeatureForProperty` / `requireLimitForProperty` compute their gate via `effectivePlanConfig(...)` instead of `hasFeature(plan, …)` / `PLAN_LIMITS[plan]`. Behaviour for legacy rows is identical.

- [ ] **Step 1: Write the failing test (mock the admin client)**

```typescript
import { describe, expect, it, vi, beforeEach } from "vitest";

const rows: Record<string, { plan: string; billing_model: string; settings: unknown }> = {};
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: rows["p1"] ?? null }),
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/supabase/get-property-id", () => ({ getProperty: vi.fn() }));

import { requireFeatureForProperty } from "../server";

describe("requireFeatureForProperty honours billing_model", () => {
  beforeEach(() => { for (const k of Object.keys(rows)) delete rows[k]; });

  it("legacy pro is DENIED ai_concierge (unchanged behaviour)", async () => {
    rows["p1"] = { plan: "pro", billing_model: "legacy", settings: null };
    const res = await requireFeatureForProperty("p1", "ai_concierge");
    expect(res?.status).toBe(403);
  });

  it("per_unit pro is ALLOWED ai_concierge (full feature set)", async () => {
    rows["p1"] = { plan: "pro", billing_model: "per_unit", settings: null };
    const res = await requireFeatureForProperty("p1", "ai_concierge");
    expect(res).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/plans/__tests__/server-resolver.test.ts`
Expected: FAIL — per_unit case returns 403 (billing_model not yet consulted).

- [ ] **Step 3: Edit `src/lib/plans/server.ts`**

Update the import block (add `effectivePlanConfig`, `BillingModel`; drop the now-unused `hasFeature`, `PLAN_LIMITS`):

```typescript
import {
  type Feature,
  type Plan,
  type BillingModel,
  effectivePlanConfig,
  requiredPlan,
  PLAN_LABELS,
} from "./config";
```

Replace `getPlanForProperty` with a version that also returns the billing model:

```typescript
/** Fetches plan + billing_model for a property_id (no auth session required). */
async function getPlanForProperty(
  propertyId: string,
): Promise<{ plan: Plan; billingModel: BillingModel }> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("properties")
    .select("plan, billing_model, settings")
    .eq("id", propertyId)
    .single();
  // The `plan` column is authoritative (see #331 M-14 / Session 11). The
  // `?? settings.plan` term is a no-op (column is NOT NULL DEFAULT 'free').
  const plan =
    (data?.plan as Plan | undefined) ??
    ((data?.settings as Record<string, unknown> | null)?.plan as Plan | undefined) ??
    "free";
  const billingModel = ((data?.billing_model as BillingModel | undefined) ?? "legacy");
  return { plan, billingModel };
}
```

In `requireFeature`, read the property's billing model and gate via effective config:

```typescript
    const plan =
      (property.plan as Plan | undefined) ??
      ((property.settings as Record<string, unknown>)?.plan as Plan | undefined) ??
      "free";
    const billingModel = ((property as { billing_model?: BillingModel }).billing_model) ?? "legacy";
    if (effectivePlanConfig(plan, billingModel).features.includes(feature)) return null;
```

In `requireFeatureForProperty`:

```typescript
  const { plan, billingModel } = await getPlanForProperty(propertyId);
  if (effectivePlanConfig(plan, billingModel).features.includes(feature)) return null;
```

In `requireLimitForProperty`, replace the plan/limits lines:

```typescript
  const { plan, billingModel } = await getPlanForProperty(propertyId);
  const limits = effectivePlanConfig(plan, billingModel).limits;
```

(The rest of `requireLimitForProperty` is unchanged — it already reads `limits.maxRooms` etc. Keep `PLAN_LABELS[plan]` in the error strings.)

- [ ] **Step 4: Verify `getProperty()` returns `billing_model`**

Run: `grep -n "select" src/lib/supabase/get-property-id.ts`
If it selects specific columns (not `*`), add `billing_model` to the select list so `requireFeature` can read it. If it uses `select("*")`, no change needed.

- [ ] **Step 5: Run test + typecheck**

Run: `npx vitest run src/lib/plans/__tests__/server-resolver.test.ts`
Expected: PASS.
Run: `npx tsc --noEmit`
Expected: no errors (confirms no other consumer relied on the old `getPlanForProperty` return shape — it is module-private).

- [ ] **Step 6: Commit**

```bash
git add src/lib/plans/server.ts src/lib/plans/__tests__/server-resolver.test.ts src/lib/supabase/get-property-id.ts
git commit -m "feat(billing): resolvers consult billing_model via effectivePlanConfig"
```

---

### Task 6: New-model checkout branch (behind `NEW_BILLING_ENABLED`)

**Files:**
- Modify: `src/app/api/stripe/subscribe/route.ts`
- Create: `src/lib/stripe/per-unit-checkout.ts` (line-item builder, unit-testable)
- Test: `src/lib/stripe/__tests__/per-unit-checkout.test.ts`

**Approach:** extract the line-item + counts logic into a pure-ish helper so it can be tested without the full request; the route just branches on the flag.

- [ ] **Step 1: Write the failing test for the builder (mocked Stripe + counts)**

```typescript
import { describe, expect, it, vi } from "vitest";
import { buildPerUnitLineItems } from "../per-unit-checkout";

const stripe = {
  products: { list: vi.fn(async () => ({ data: [] })), create: vi.fn(async () => ({ id: "prod_0" })) },
  prices: {
    list: vi.fn(async () => ({ data: [] })),
    create: vi.fn(async (a: any) => ({ id: `price_${a.metadata.bedly_price_kind}_${a.recurring.interval}`, ...a })),
  },
} as any;

describe("buildPerUnitLineItems", () => {
  it("maps counts to Stripe line_items with quantities", async () => {
    const r = await buildPerUnitLineItems(stripe, { properties: 2, units: 10, interval: "month", currency: "eur" });
    expect(r.requiresEnterprise).toBe(false);
    expect(r.lineItems).toEqual([
      { price: "price_base_first_property_month", quantity: 1 },
      { price: "price_additional_property_month", quantity: 1 },
      { price: "price_per_unit_month", quantity: 10 },
    ]);
  });

  it("signals enterprise above the ceiling (no line items)", async () => {
    const r = await buildPerUnitLineItems(stripe, { properties: 6, units: 3, interval: "month", currency: "eur" });
    expect(r.requiresEnterprise).toBe(true);
    expect(r.lineItems).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/stripe/__tests__/per-unit-checkout.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Create `src/lib/stripe/per-unit-checkout.ts`**

```typescript
import type Stripe from "stripe";
import { composeSubscriptionItems } from "@/lib/plans/subscription-items";
import { findOrCreatePerUnitPrices, type PerUnitCurrency, type StripeInterval } from "./plans";

export interface BuildInput {
  properties: number;
  units: number;
  interval: StripeInterval;
  currency: PerUnitCurrency;
}

export interface BuildResult {
  requiresEnterprise: boolean;
  lineItems: { price: string; quantity: number }[];
  monthly: number;
}

/** Resolves composeSubscriptionItems into concrete Stripe price IDs. */
export async function buildPerUnitLineItems(
  stripe: Stripe,
  input: BuildInput,
): Promise<BuildResult> {
  const composed = composeSubscriptionItems({
    properties: input.properties,
    units: input.units,
    currency: input.currency === "chf" ? "CHF" : "EUR",
  });
  if (composed.requiresEnterprise) {
    return { requiresEnterprise: true, lineItems: [], monthly: composed.monthly };
  }
  const prices = await findOrCreatePerUnitPrices(stripe, {
    interval: input.interval,
    currency: input.currency,
  });
  const lineItems = composed.items.map((it) => ({
    price: prices[it.priceKind].id,
    quantity: it.quantity,
  }));
  return { requiresEnterprise: false, lineItems, monthly: composed.monthly };
}
```

> Note: `StripeInterval` must be exported from `src/lib/stripe/plans.ts`. It already is (`export type StripeInterval = "month" | "year"`). If not, add the export.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/stripe/__tests__/per-unit-checkout.test.ts`
Expected: PASS.

- [ ] **Step 5: Add the flag-gated branch in `src/app/api/stripe/subscribe/route.ts`**

Add imports at the top:

```typescript
import { createAdminClient } from "@/lib/supabase/admin";
import { buildPerUnitLineItems } from "@/lib/stripe/per-unit-checkout";
```

Immediately after `const { plan, billing } = parsed.data;` (and before the legacy `STRIPE_PLAN_CATALOG` check), insert the branch. Note the existing route declares `const interval …` and `const baseUrl …` further down — MOVE those two declarations up to just before this branch and DELETE the later duplicates so they aren't declared twice:

```typescript
    const interval = billing === "annual" ? ("year" as const) : ("month" as const);
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    // ── Phase 3: dormant per-unit path. Off by default; legacy path below is
    // byte-for-byte unchanged when NEW_BILLING_ENABLED is unset. ──
    if (process.env.NEW_BILLING_ENABLED === "true") {
      const admin = createAdminClient();
      const { data: props } = await admin
        .from("properties")
        .select("id")
        .eq("owner_user_id", auth.user.id)
        .is("archived_at", null);
      const propertyIds = (props ?? []).map((p: { id: string }) => p.id);
      const propertyCount = Math.max(1, propertyIds.length);
      let unitCount = 0;
      if (propertyIds.length > 0) {
        const { count } = await admin
          .from("rooms")
          .select("id", { count: "exact", head: true })
          .in("property_id", propertyIds);
        unitCount = count ?? 0;
      }

      const built = await buildPerUnitLineItems(stripe, {
        properties: propertyCount,
        units: unitCount,
        interval,
        currency: "eur", // CHF geo-selection is a launch-time item (see spec §Out of scope)
      });
      if (built.requiresEnterprise) {
        return NextResponse.json(
          { error: "Your size requires an Enterprise plan.", requiresEnterprise: true },
          { status: 409 },
        );
      }

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer_email: auth.user.email,
        line_items: built.lineItems,
        metadata: { user_id: auth.user.id, plan: "pro", billing_model: "per_unit" },
        subscription_data: {
          metadata: { user_id: auth.user.id, plan: "pro", billing_model: "per_unit" },
        },
        success_url: `${baseUrl}/manager/settings/billing?billing=success`,
        cancel_url: `${baseUrl}/manager/settings/billing?billing=cancelled`,
      });
      return NextResponse.json({ url: session.url });
    }
```

- [ ] **Step 6: Typecheck + lint**

Run: `npx tsc --noEmit`
Run: `npx eslint src/app/api/stripe/subscribe/route.ts src/lib/stripe/per-unit-checkout.ts`
Expected: clean.

- [ ] **Step 7: Commit**

```bash
git add src/app/api/stripe/subscribe/route.ts src/lib/stripe/per-unit-checkout.ts src/lib/stripe/__tests__/per-unit-checkout.test.ts
git commit -m "feat(billing): flag-gated per-unit checkout branch"
```

---

### Task 7: Webhook persists `billing_model`

**Files:**
- Modify: `src/app/api/stripe/webhook/route.ts`

**Approach:** read `billing_model` from metadata (default `'legacy'`) and add it to both the settings and column patches. Legacy subscriptions carry no `billing_model` metadata → default keeps them `'legacy'`.

- [ ] **Step 1: Edit `checkout.session.completed` (around line 184–200)**

Replace the metadata read + `updateOwnerSubscriptionState` call:

```typescript
        const plan = session.metadata?.plan;
        const userId = session.metadata?.user_id;
        const billingModel = session.metadata?.billing_model ?? "legacy";
        if (plan && userId && session.subscription) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
          const customerId = subscription.customer as string;

          await withRetry(async () => {
            await updateOwnerSubscriptionState(
              userId,
              {
                plan,
                billing_model: billingModel,
                stripe_customer_id: customerId,
                stripe_subscription_id: subscription.id,
              },
              { plan, billing_model: billingModel, stripe_customer_id: customerId }
            );
          });

          notifySlack(`New subscription: ${plan} plan (${billingModel}) by user ${userId}`, "payment");
        }
```

- [ ] **Step 2: Edit `customer.subscription.updated` (around line 235–254)**

Add the billing-model read after the `plan` line and include it in both patches:

```typescript
        const plan = subscription.metadata?.plan;
        const billingModel = subscription.metadata?.billing_model ?? "legacy";
        const effectivePlan = subscription.status === "active" ? plan : "free";
        // …existing cancelAtPeriodEnd / cancelAt lines stay …
        if (userId && plan) {
          await withRetry(async () => {
            await updateOwnerSubscriptionState(
              userId,
              {
                plan: effectivePlan,
                billing_model: billingModel,
                stripe_cancel_at_period_end: cancelAtPeriodEnd,
                stripe_cancel_at: cancelAt,
              },
              { plan: effectivePlan, billing_model: billingModel }
            );
          });
        }
```

(`customer.subscription.deleted` is left unchanged — plan→free makes billing_model irrelevant to gating, and leaving it avoids clobbering.)

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: clean (`billing_model` is a plain column; patches are `Record<string, unknown>`).

- [ ] **Step 4: Manual reasoning check (no live Stripe in CI)**

Confirm by reading: a legacy subscribe (metadata has no `billing_model`) → `billingModel = 'legacy'` → column stays `'legacy'` → dormancy preserved. A per-unit subscribe → `'per_unit'` stamped.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/stripe/webhook/route.ts
git commit -m "feat(billing): webhook persists billing_model from subscription metadata"
```

---

### Task 8: `syncSubscriptionQuantity` — proration on room/property change

**Files:**
- Create: `src/lib/stripe/sync-quantity.ts`
- Test: `src/lib/stripe/__tests__/sync-quantity.test.ts`

**Approach:** given an owner, recompute counts and update the active subscription's item quantities. Existing sub items are matched to price kinds via each price's `metadata.bedly_price_kind`. **No-op** unless the owner has a `per_unit` subscription. Dependencies are injected so the function is unit-testable without the DB.

- [ ] **Step 1: Write the failing test (stripe mocked, deps injected)**

```typescript
import { describe, expect, it, vi } from "vitest";
import { syncSubscriptionQuantity } from "../sync-quantity";

describe("syncSubscriptionQuantity", () => {
  it("no-ops when the owner has no per_unit subscription", async () => {
    const stripe = { subscriptions: { retrieve: vi.fn(), update: vi.fn() } } as any;
    const r = await syncSubscriptionQuantity("owner1", stripe, {
      countProperties: async () => 1,
      countUnits: async () => 3,
      loadPerUnitSub: async () => null,
    });
    expect(r.synced).toBe(false);
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("updates item quantities for a per_unit subscription", async () => {
    const stripe = {
      products: { list: vi.fn(async () => ({ data: [{ id: "prod_0", metadata: { bedly_product: "pro_per_unit" } }] })), create: vi.fn() },
      prices: {
        list: vi.fn(async () => ({ data: [
          { id: "price_base", metadata: { bedly_price_kind: "base_first_property" }, unit_amount: 1900, currency: "eur", recurring: { interval: "month" } },
          { id: "price_unit", metadata: { bedly_price_kind: "per_unit" }, unit_amount: 800, currency: "eur", recurring: { interval: "month" } },
          { id: "price_addl", metadata: { bedly_price_kind: "additional_property" }, unit_amount: 1000, currency: "eur", recurring: { interval: "month" } },
        ] })),
        create: vi.fn(),
      },
      subscriptions: {
        retrieve: vi.fn(async () => ({
          id: "sub_1",
          items: {
            data: [
              { id: "si_base", price: { metadata: { bedly_price_kind: "base_first_property" } } },
              { id: "si_unit", price: { metadata: { bedly_price_kind: "per_unit" } } },
            ],
          },
        })),
        update: vi.fn(async () => ({})),
      },
    } as any;

    const r = await syncSubscriptionQuantity("owner1", stripe, {
      countProperties: async () => 1,
      countUnits: async () => 5,
      loadPerUnitSub: async () => ({ subscriptionId: "sub_1" }),
    });

    expect(r.synced).toBe(true);
    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({
        items: expect.arrayContaining([
          { id: "si_base", quantity: 1 },
          { id: "si_unit", quantity: 5 },
        ]),
        proration_behavior: "create_prorations",
      }),
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/stripe/__tests__/sync-quantity.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Create `src/lib/stripe/sync-quantity.ts`**

```typescript
import type Stripe from "stripe";
import { composeSubscriptionItems } from "@/lib/plans/subscription-items";
import { findOrCreatePerUnitPrices, type PerUnitPriceKind } from "./plans";

// Dependency seam so the function is unit-testable without the DB. In
// production, the caller passes real implementations backed by the admin client.
export interface SyncDeps {
  countProperties: () => Promise<number>;
  countUnits: () => Promise<number>;
  /** Returns the owner's active per_unit subscription, or null (→ no-op). */
  loadPerUnitSub: () => Promise<{ subscriptionId: string } | null>;
  interval?: "month" | "year";
  currency?: "eur" | "chf";
}

export async function syncSubscriptionQuantity(
  ownerUserId: string,
  stripe: Stripe,
  deps: SyncDeps,
): Promise<{ synced: boolean }> {
  const sub = await deps.loadPerUnitSub();
  if (!sub) return { synced: false };

  const [properties, units] = await Promise.all([deps.countProperties(), deps.countUnits()]);
  const composed = composeSubscriptionItems({ properties, units });
  if (composed.requiresEnterprise) {
    // Crossed the self-service ceiling mid-life — do not silently reprice.
    // A launch-phase flow handles the Enterprise upsell.
    return { synced: false };
  }

  const interval = deps.interval ?? "month";
  const currency = deps.currency ?? "eur";
  const prices = await findOrCreatePerUnitPrices(stripe, { interval, currency });
  const priceIdByKind: Record<PerUnitPriceKind, string> = {
    base_first_property: prices.base_first_property.id,
    additional_property: prices.additional_property.id,
    per_unit: prices.per_unit.id,
  };

  const full = await stripe.subscriptions.retrieve(sub.subscriptionId);
  const existingByKind = new Map<string, string>(); // kind → subscription_item.id
  for (const item of full.items.data) {
    const kind = (item.price.metadata as Record<string, string>)?.bedly_price_kind;
    if (kind) existingByKind.set(kind, item.id);
  }

  const desired = new Map(composed.items.map((i) => [i.priceKind, i.quantity]));
  const updateItems: Stripe.SubscriptionUpdateParams.Item[] = [];

  // Update or add each desired kind.
  for (const [kind, quantity] of desired) {
    const existingId = existingByKind.get(kind);
    if (existingId) updateItems.push({ id: existingId, quantity });
    else updateItems.push({ price: priceIdByKind[kind as PerUnitPriceKind], quantity });
  }
  // Remove kinds no longer desired (e.g. dropped back to a single property).
  for (const [kind, itemId] of existingByKind) {
    if (!desired.has(kind as PerUnitPriceKind)) updateItems.push({ id: itemId, deleted: true });
  }

  await stripe.subscriptions.update(sub.subscriptionId, {
    items: updateItems,
    proration_behavior: "create_prorations",
  });

  return { synced: true };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/stripe/__tests__/sync-quantity.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/stripe/sync-quantity.ts src/lib/stripe/__tests__/sync-quantity.test.ts
git commit -m "feat(billing): syncSubscriptionQuantity with proration (dep-injected)"
```

> **Note for the executor:** call-site wiring (invoking `syncSubscriptionQuantity` from the room/property create + archive routes with admin-backed `SyncDeps`, guarded by `billing_model === 'per_unit'`) is intentionally deferred to the launch-activation phase — during dormancy nothing is `per_unit`, so there is nothing to sync. The helper is shipped and tested now.

---

### Task 9: Confirm-cost quote endpoint + dialog (inert for legacy)

**Files:**
- Create: `src/app/api/stripe/quote/route.ts`
- Create: `src/components/manager/AddUnitConfirm.tsx`
- Test: `src/components/manager/__tests__/AddUnitConfirm.test.tsx`

**Approach:** the endpoint returns the owner's current `{properties, units, monthly}` and the monthly with one more unit, using `computePrice` (no Stripe call). The dialog renders "€current → €next / mo — confirm?". The component + endpoint ship + are tested now; opening the dialog from the rooms page is wired at launch alongside Task 8's call sites.

- [ ] **Step 1: Write the quote endpoint**

```typescript
// src/app/api/stripe/quote/route.ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { computePrice } from "@/lib/plans/revenue-model";

export async function GET() {
  const auth = await requireAuth({});
  if (auth.error) return auth.error;
  const admin = createAdminClient();
  const { data: props } = await admin
    .from("properties")
    .select("id")
    .eq("owner_user_id", auth.user.id)
    .is("archived_at", null);
  const propertyIds = (props ?? []).map((p: { id: string }) => p.id);
  const properties = Math.max(1, propertyIds.length);
  let units = 0;
  if (propertyIds.length > 0) {
    const { count } = await admin
      .from("rooms")
      .select("id", { count: "exact", head: true })
      .in("property_id", propertyIds);
    units = count ?? 0;
  }
  const current = computePrice({ properties, units });
  const withOneMore = computePrice({ properties, units: units + 1 });
  return NextResponse.json({
    properties,
    units,
    monthly: current.monthly,
    nextUnitMonthly: withOneMore.monthly,
    requiresEnterprise: withOneMore.requiresEnterprise,
    currency: current.currency,
  });
}
```

> Verify `requireAuth`'s call signature first: `grep -n "export.*requireAuth" src/lib/supabase/auth-guard.ts`. The subscribe route calls `requireAuth({ requireMfa: true })`; here we want a plain authed read — pass `{}` (or match whatever the no-MFA form is).

- [ ] **Step 2: Write the failing dialog test**

```typescript
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AddUnitConfirm } from "../AddUnitConfirm";

describe("<AddUnitConfirm>", () => {
  it("shows the current → next price and confirms", () => {
    const onConfirm = vi.fn();
    render(
      <AddUnitConfirm open currentMonthly={43} nextMonthly={51} currency="EUR"
        onConfirm={onConfirm} onCancel={() => {}} />,
    );
    expect(screen.getByText(/43/)).toBeInTheDocument();
    expect(screen.getByText(/51/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when closed", () => {
    const { container } = render(
      <AddUnitConfirm open={false} currentMonthly={43} nextMonthly={51} currency="EUR"
        onConfirm={() => {}} onCancel={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/components/manager/__tests__/AddUnitConfirm.test.tsx`
Expected: FAIL — component missing.

- [ ] **Step 4: Verify the DS Dialog exports, then create the component**

Run: `grep -n "export" src/components/ui/dialog.tsx`
Use the actual exported names below (adjust if `DialogFooter`/`DialogHeader` differ — do NOT invent new DS components):

```tsx
"use client";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface AddUnitConfirmProps {
  open: boolean;
  currentMonthly: number;
  nextMonthly: number;
  currency: "EUR" | "CHF";
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirm-cost dialog shown before adding a room/unit on a per_unit plan.
 * Pure presentation — the caller owns the quote fetch and the create action.
 */
export function AddUnitConfirm({
  open, currentMonthly, nextMonthly, currency, onConfirm, onCancel,
}: AddUnitConfirmProps) {
  if (!open) return null;
  const sym = currency === "CHF" ? "CHF " : "€";
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adding a unit updates your plan</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Your monthly total changes from{" "}
          <span className="font-semibold text-foreground">{sym}{currentMonthly}</span>{" "}to{" "}
          <span className="font-semibold text-foreground">{sym}{nextMonthly}</span>/mo.
          The difference is prorated for the current period.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={onConfirm}>Confirm</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/manager/__tests__/AddUnitConfirm.test.tsx`
Expected: PASS.

- [ ] **Step 6: Typecheck + lint + commit**

```bash
npx tsc --noEmit
npx eslint src/app/api/stripe/quote/route.ts src/components/manager/AddUnitConfirm.tsx
git add src/app/api/stripe/quote/route.ts src/components/manager/AddUnitConfirm.tsx src/components/manager/__tests__/AddUnitConfirm.test.tsx
git commit -m "feat(billing): confirm-cost quote endpoint + AddUnitConfirm dialog"
```

---

### Task 10: Client mirror — effective config in `context.tsx`

**Files:**
- Modify: `src/lib/plans/context.tsx`
- Test: `src/lib/plans/__tests__/context-effective.test.tsx`

**Approach:** the client plan context already fetches the property and reads `plan`. Add `billing_model` to what it reads and compute `has()` / `canAdd()` off `effectivePlanConfig` so the UI matches the server.

- [ ] **Step 1: Read the current context to find the fetch + `has`/`canAdd`**

Run: `grep -n "plan\|billing_model\|hasFeature\|canAddRoom\|effectivePlanConfig" src/lib/plans/context.tsx`

- [ ] **Step 2: Write the failing test**

```typescript
import { describe, expect, it } from "vitest";
import { computeClientConfig } from "../context";

describe("computeClientConfig (UI mirror of the server resolver)", () => {
  it("per_unit pro exposes ai_concierge; legacy pro does not", () => {
    expect(computeClientConfig("pro", "per_unit").features).toContain("ai_concierge");
    expect(computeClientConfig("pro", "legacy").features).not.toContain("ai_concierge");
  });
});
```

- [ ] **Step 3: Export a small `computeClientConfig` from `context.tsx` that delegates to `effectivePlanConfig`**

```typescript
import { effectivePlanConfig, type Plan, type BillingModel } from "./config";

export function computeClientConfig(plan: Plan, billingModel: BillingModel) {
  return effectivePlanConfig(plan, billingModel);
}
```

Then, in the provider: read `billing_model` from the fetched property (default `"legacy"`), store it in state, and change `has(feature)` to `computeClientConfig(plan, billingModel).features.includes(feature)` and `canAdd(count)` to `count < computeClientConfig(plan, billingModel).limits.maxRooms`. Legacy rows are unchanged.

- [ ] **Step 4: Run test + typecheck**

Run: `npx vitest run src/lib/plans/__tests__/context-effective.test.tsx`
Run: `npx tsc --noEmit`
Expected: PASS + clean.

- [ ] **Step 5: Commit**

```bash
git add src/lib/plans/context.tsx src/lib/plans/__tests__/context-effective.test.tsx
git commit -m "feat(billing): client plan context mirrors effectivePlanConfig"
```

---

## Final verification (after all tasks)

- [ ] **Full test suite:** `npx vitest run` — all green.
- [ ] **Typecheck:** `npx tsc --noEmit` — clean.
- [ ] **Lint:** `npx eslint src/lib/plans src/lib/stripe src/app/api/stripe src/components/manager/AddUnitConfirm.tsx` — clean.
- [ ] **Dormancy proof:** with no `NEW_BILLING_ENABLED` env and a `legacy` property, confirm (by test + reasoning) that `effectivePlanConfig` returns today's config, the subscribe route takes the legacy branch, and the webhook stamps `billing_model='legacy'`. Production behaviour is unchanged.
- [ ] **Migration parity note:** the migration is applied to staging in Task 1; production is applied at the promote that ships this code (additive, safe).
- [ ] **Push + PR** to `main` (staging). Do NOT flip `NEW_BILLING_ENABLED` anywhere.

## Out of scope (explicitly not in this plan)

Executing grandfathering (populating `price_locked_until`, the transition job) · flipping `NEW_BILLING_ENABLED` at launch · migrating the ~29 existing subscriptions · call-site wiring of `syncSubscriptionQuantity` into room/property CRUD (deferred to activation) · live CHF currency selection · swapping the live `/pricing` page · the €49/€149 vs €59/€179 catalog reconciliation.
