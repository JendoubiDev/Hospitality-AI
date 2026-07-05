# Spec — Per-unit billing engine (dormant)

**Date:** 2026-07-05
**Phase:** 3 of the base + per-unit revenue model
**Depends on:** `computePrice` / `REVENUE_MODEL` (`src/lib/plans/revenue-model.ts`, PR #447) · pricing-page preview (PR #451)
**Origin:** Turn the priced-but-unwired revenue model into a real Stripe billing engine — but **dormant**: built end-to-end, wired only to a flag-gated new-model checkout, charging no one until public go-live. Grandfathering is *designed here, executed later*.

## Guiding constraint — "dormant means prod is byte-for-byte identical"

Everything in this phase is **additive and flag-gated**. With `NEW_BILLING_ENABLED=false` (the default) and every property still `billing_model='legacy'` (the column default), all ~50 plan/feature/limit gate sites, the existing fixed-price checkout, the webhook, and the billing portal behave exactly as they do today. No existing subscription is touched; no existing customer sees any change. This is the acceptance bar for the whole phase.

## Ground truth (current billing) — for reference

- **Fixed-price plans**, no quantities: `src/lib/stripe/plans.ts` `STRIPE_PLAN_CATALOG` charges **Pro €59/mo, Business €179/mo** (note: differs from the €49/€149 marketing copy — a launch-time reconciliation item, out of scope here). Prices created idempotently via `findOrCreatePrice(stripe, plan, interval)` keyed on product metadata; **no price env vars**.
- **Checkout:** `POST /api/stripe/subscribe` (`plan: pro|business`, `billing: monthly|annual`) → checkout session `line_items:[{price, quantity:1}]`, subscription metadata `{user_id, plan}`.
- **Webhook:** `POST /api/stripe/webhook` — `checkout.session.completed` / `customer.subscription.updated` / `.deleted` write `properties.plan` (column, authoritative) + a `settings` JSONB mirror for all of the owner's properties via `updateOwnerSubscriptionState()`.
- **Portal:** `POST /api/stripe/portal` supports `intent:"switch_to_plan"` via Stripe `subscription_update_confirm` (Stripe handles proration).
- **Plan resolution:** `getPlanForProperty()` (`src/lib/plans/server.ts`) reads `properties.plan` (fallback legacy `settings.plan` — a no-op per Session 11). `requireFeature` / `requireFeatureForProperty` / `requireLimit` gate ~50 sites. `Plan = free|pro|business|enterprise`. `PLAN_LIMITS`, `PLAN_FEATURES`, `PLAN_PRICES`, `hasFeature`, `canAddRoom`, `requiredPlan` in `src/lib/plans/config.ts`.
- **No** quantity/unit columns, **no** grandfathering columns today.

## Design

### A. The dormant switch (two levers)

1. **`properties.billing_model`** — `text NOT NULL DEFAULT 'legacy'`, values `'legacy' | 'per_unit'`. A property is billed under the new engine **only** when `per_unit`. Default keeps every existing row `legacy`. Fail-safe: any unknown value is treated as `legacy`.
2. **`NEW_BILLING_ENABLED`** env flag (default `false`) — gates the new-model **checkout entry point**. While `false`, signups keep the current fixed-price path (or none, during pilot). Flipped `true` at go-live so new signups create `per_unit` subscriptions.
3. **`properties.price_locked_until`** — `timestamptz NULL`. Grandfathering marker: **column added now, populated at launch** (existing paying properties → launch + 12 months). No code executes on it this phase beyond being read-through-nullable.

Migration is additive-only (two nullable/defaulted columns) → **zero behavior change** on apply.

### B. Stripe product & price structure (quantity-based, not metered)

One Stripe Product **"Bedly Pro (per-unit)"**. Three **recurring** Prices per (currency × interval):

| Price kind | Monthly | Annual (×10) | qty |
|---|---|---|---|
| `base_first_property` | €19 | €190 | always 1 |
| `additional_property` | €10 | €100 | `properties − 1` (omit line if 0) |
| `per_unit` | €8 | €80 | total units |

- Same numeric amounts in **CHF** (separate Price objects, `currency: chf`).
- Created idempotently by a new helper **`findOrCreatePerUnitPrices(stripe, {interval, currency})`** in `src/lib/stripe/plans.ts`, keyed on product + Price metadata (`bedly_price_kind`, `interval`, `currency`) — mirrors the existing `findOrCreatePrice` pattern. No env vars.
- A subscription carries all applicable line items on **one** subscription (base + optional additional-property + per_unit).

### C. Quantity composition — pure module

New **`src/lib/plans/subscription-items.ts`**:

```
composeSubscriptionItems({ properties, units, interval, currency })
  → { requiresEnterprise: boolean, items: { priceKind, quantity }[] }
```

- Reuses `computePrice` for the ceiling check and stays consistent with it (same `REVENUE_MODEL` constants).
- `requiresEnterprise` true → returns no items (caller routes to contact-us; never creates a self-service sub above 5 properties / 30 units).
- Price-ID resolution (kind → Stripe price id) happens at the **call boundary** via `findOrCreatePerUnitPrices`, keeping this module pure and fully unit-testable. This is the heart of the dormant engine.

### D. New-model checkout (flag-gated)

`POST /api/stripe/subscribe` gains a branch: when `NEW_BILLING_ENABLED`, it ignores the fixed `plan` param and instead:
- counts the owner's **units** (non-archived `rooms`, via `unit_kind`) and **properties** (non-archived),
- builds `line_items` from `composeSubscriptionItems`,
- creates the subscription checkout with metadata `{ user_id, billing_model: 'per_unit' }`,
- on success the webhook sets `plan='pro'` + `billing_model='per_unit'` for the owner's properties.
- Above the ceiling → 409 / contact-us response (no session created).

Legacy path is untouched when the flag is off.

### E. Quantity sync on room/property CRUD (immediate + confirm-cost)

- **`syncSubscriptionQuantity(ownerUserId)`** — recomputes counts, updates the active subscription's item quantities via Stripe with **default proration**. **No-op** unless the owner's properties are `billing_model='per_unit'` → inert for every legacy customer.
- **Confirm-cost UX:** before an add that raises the bill, a client dialog shows "€X → €Y/mo — confirm?" using a `computePrice` quote (local, or a thin `GET /api/stripe/quote` if server-side counts are needed). On confirm, the room/property create proceeds and `syncSubscriptionQuantity` fires.
- **Removal / archive** → `syncSubscriptionQuantity` fires (decrement → proration credit).
- Hooked into the manager room-add / room-archive and property-add / property-archive flows. All inert while dormant.

### F. Webhook changes

- `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`: unchanged plan-writing, **plus** persist `billing_model` from subscription metadata. A `per_unit` active subscription resolves `plan='pro'`.
- No metered/usage-record events (quantity-based, not usage-metered).

### G. Plan & feature resolution (branch in the resolver)

- `Plan` type stays `free|pro|business|enterprise`. **`business` is retained** for grandfathered customers (also = everything); it is simply no longer sold.
- `getPlanForProperty()` is extended to also read `billing_model` and return an **effective** limit/feature set:
  - `per_unit` → features = **all** (no paywall, per the revenue-model spec); limits = **5 properties / 30 units**, bookings ∞.
  - `legacy` → **exactly today's** `PLAN_LIMITS` / `PLAN_FEATURES` for that `plan`.
- Concretely: introduce `effectivePlanConfig(plan, billingModel)` returning `{ features, limits }`; the branch is localized to the resolver so the ~50 call sites are unchanged. `hasFeature` / `canAddRoom` / `requireLimit` consume the effective config.
- **Free** unchanged — keep the current `maxBookingsPerMonth: 10` (1 property, 3 rooms); a bump to ~15 is cosmetic and deferred to launch.

### H. What ships this phase (all dormant)

1. Migration `NNN_billing_model_and_price_lock.sql` — adds `billing_model` + `price_locked_until` (additive, idempotent).
2. `src/lib/plans/subscription-items.ts` + unit tests.
3. `findOrCreatePerUnitPrices` in `src/lib/stripe/plans.ts` + tests (Stripe mocked — **no live Stripe in CI**).
4. New-model branch in `POST /api/stripe/subscribe` behind `NEW_BILLING_ENABLED`.
5. `syncSubscriptionQuantity` helper + confirm-cost quote + client dialog wiring (inert for legacy).
6. Webhook: persist `billing_model`.
7. `effectivePlanConfig` branch in `src/lib/plans/server.ts` (+ `context.tsx` mirror for client).
8. Flag off everywhere → prod behavior identical (the acceptance bar).

## Testing

- **Unit:** `computePrice` (done); `composeSubscriptionItems` (qty math, annual ×10, CHF, enterprise ceiling → no items); `findOrCreatePerUnitPrices` idempotency (mocked Stripe); `effectivePlanConfig` (legacy plan → unchanged config; per_unit → full features + 5/30 limits).
- **Webhook:** mocked `customer.subscription.updated` with `billing_model:'per_unit'` metadata → `plan='pro'` + `billing_model` persisted.
- **Dormancy guard:** a test asserting that with flag off + `legacy` property, the resolver returns identical config to `PLAN_LIMITS`/`PLAN_FEATURES` (regression fence against accidental leakage).
- No network/live-Stripe calls in CI.

## Out of scope (later phases)

- **Executing** grandfathering (populating `price_locked_until`, the transition job).
- Flipping `NEW_BILLING_ENABLED` at launch; migrating the ~29 existing subscriptions.
- Swapping live `/pricing` to the new model (still the €49/€149 → €59/€179 reconciliation open too).
- Live CHF validation; annual-vs-monthly proration edge polish beyond Stripe defaults.

## Open questions — resolved

- **Stripe metered vs quantity-based** → **quantity-based** (you pay for what you have, not usage).
- **Quantity sync timing** → **immediate + confirm-cost dialog** with Stripe default proration.
- **Tiers/feature-gating** → **Free / Pro / Enterprise**; Pro = everything; `business` retained legacy-only; new limits/features apply **only** to `per_unit` properties (legacy untouched).
- **Scope now** → **engine ready but dormant**; no live re-billing; grandfathering designed, not executed.
