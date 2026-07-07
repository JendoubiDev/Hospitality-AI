# Spec — Activate the per-unit pricing model (staging)

**Date:** 2026-07-07
**Phase:** Activation of the base + per-unit revenue model (follows Phase 1 `computePrice` #447, Phase 2 preview #451, Phase 3 dormant engine #455).
**Origin:** Giuseppe: "activate the new pricing model" → narrowed to **staging only** for now. Production is explicitly **not** touched in this phase.

## Constraint — staging-only, production untouched

Everything here is validated on **staging** with `NEW_BILLING_ENABLED=true` and Stripe **test-mode** keys. Production stays dormant (flag unset, all properties `billing_model='legacy'`). No production flag flip, no real-customer migration. Confirmed ground truth: production currently has **0 active Stripe subscriptions** (26 comped `business` pilot properties + 3 `free`), so grandfathering has no real victims yet — it is built forward-looking and exercised only on staging test data.

The dormant engine (Phase 3) already ships: `NEW_BILLING_ENABLED` flag, `billing_model` column (migration 119), `composeSubscriptionItems`, `findOrCreatePerUnitPrices`, `effectivePlanConfig`, the flag-gated per-unit checkout branch, webhook `billing_model` persistence, `syncSubscriptionQuantity` (dep-injected, interval/currency from the existing sub), and the `AddUnitConfirm` dialog + `/api/stripe/quote`. This phase **wires them up** and adds grandfathering + CHF + the public `/pricing` swap.

## Scope (all four, staging)

### 1. Sync-on-CRUD + confirm-cost (the core loop)

**Goal:** a `per_unit` host's subscription quantity always matches their actual size, with an explicit confirm-cost step on increases.

- New helper **`buildSyncDeps(ownerUserId)`** (`src/lib/stripe/sync-deps.ts`) — assembles the admin-backed `SyncDeps` for `syncSubscriptionQuantity`:
  - `countProperties` = non-archived properties owned by the user.
  - `countUnits` = non-archived `rooms` across those properties.
  - `loadPerUnitSub` = the owner's active subscription **only if** a `per_unit` property exists; returns `{ subscriptionId, interval, currency }` derived from the **existing** Stripe subscription's first recurring price (never defaulted — the Phase-3 review fix). Returns `null` otherwise → `syncSubscriptionQuantity` no-ops.
- **Call sites** (each: after the mutation succeeds, `await syncSubscriptionQuantity(ownerId, stripe, buildSyncDeps(ownerId))`, wrapped so a Stripe failure is logged + surfaced but does not roll back the room/property mutation — the mutation is the source of truth; a reconcile cron/backstop is a later concern):
  - room create, room delete, room archive (soft-delete);
  - property create, property archive.
  - Guarded so legacy owners incur zero Stripe calls (helper returns `null`).
- **Confirm-cost UX (increases only):** on the manager Rooms "add" flow, when the active property is `per_unit`, intercept the create: `GET /api/stripe/quote` → render `AddUnitConfirm` (€current → €next/mo) → on confirm, POST the room create (which triggers the sync). Decreases (delete/archive) fire the sync silently (proration credit, no dialog).

### 2. CHF geo-selection

**Goal:** Swiss hosts are billed in CHF, everyone else EUR — no more hardcoded `eur`.

- New pure `resolveBillingCurrency(country)` (`src/lib/plans/billing-currency.ts`) reusing the existing `geo-pricing.ts` rule: `CH → "chf"`, else `"eur"`.
- **Checkout** (`subscribe/route.ts` per-unit branch): currency = `resolveBillingCurrency(primaryPropertyCountry)` instead of `"eur"`. Primary property = the owner's first non-archived property (deterministic order by `created_at`).
- **Sync:** already correct — currency comes from the existing subscription's price via `buildSyncDeps`, so a sub created in CHF stays CHF.
- **Edge case (documented, deferred):** a host with properties in both CH and EU has one subscription in one currency (the primary's). Cross-currency mixing is not supported; noted in code + spec.

### 3. Grandfathering — opt-in on consent

**Goal:** an existing `legacy` paying host moves to per-unit **only** when they explicitly accept, after seeing the price delta. No unauthorized charge, ever.

- **`price_locked_until`** (column exists, migration 119): at the future production activation it is set to `activation + 12 months` for legacy paying properties. On staging we **seed** a legacy property with an old-style flat Stripe (test) subscription + a `price_locked_until` to exercise the flow. No auto-migration is tied to it.
- **Settings → Billing panel "Switch to the new pricing"** — shown only for `legacy` properties when `NEW_BILLING_ENABLED`: renders current plan/price vs the computed per-unit price for their actual size (`computePrice`), with an explicit "nothing changes until you confirm" note and the `price_locked_until` date if set.
- **`POST /api/stripe/migrate-to-per-unit`** (ownership-checked, audit-logged): builds the per-unit line items (`buildPerUnitLineItems` with the host's counts + `resolveBillingCurrency`), creates the new subscription (test-mode checkout OR direct `subscriptions.create` on the existing customer — see Open questions), cancels the old flat subscription with proration, sets `billing_model='per_unit'` + `plan='pro'` via the same single-writer path the webhook uses. Idempotent: refuses if already `per_unit`.
- **Proactive nudge:** near `price_locked_until`, an in-app banner in Billing + a functional email invite (reuse the email-outbox infra) linking to the panel. **No auto-migration.**

### 4. Swap the public `/pricing`

**Goal:** the public pricing page reflects the model the billing engine actually honours.

- `/pricing` becomes **flag-gated**: `NEW_BILLING_ENABLED` → render the new base+per-unit page (the `PricingPreview`/`PriceEstimator` content, promoted to a **public** page: real nav/footer, single `<main>`, indexable — drop `robots:noindex`, add SEO metadata + 4-locale routes); flag off → today's `PricingContent` (flat) unchanged.
- On staging (flag on) `/pricing` shows the new model; production (flag off) is byte-for-byte unchanged. This retires the `/pricing-preview` route's reason to exist at go-live (kept for now).
- **Price reconciliation:** the new model's €19/€10/€8 (→ "from €27") become the single source of truth on the public page, ending the €49/€149-marketing vs €59/€179-catalog split. The old `STRIPE_PLAN_CATALOG` flat prices are only reachable via the legacy checkout path (flag off) and are retired when production activates (out of scope here).

## Architecture / boundaries

- New pure/isolated units: `resolveBillingCurrency` (pure), `buildSyncDeps` (admin-backed dep assembler), the migrate endpoint, the Billing "switch" panel component, the public-pricing gating. Each independently testable.
- Reuse, do not duplicate: `syncSubscriptionQuantity`, `buildPerUnitLineItems`, `composeSubscriptionItems`, `computePrice`, `AddUnitConfirm`, `/api/stripe/quote`, `geo-pricing.ts`, the webhook's single-writer `updateOwnerSubscriptionState` pattern, the email-outbox.
- DS discipline: the public pricing page and Billing panel use `src/components/ui/*` primitives only; one pink primary per view.
- `plan`/`billing_model` column-authority rule preserved (Session 11 / Phase 3): the migrate endpoint writes the columns, never relies on `settings.*` to rescue state.

## Testing

- **Unit:** `resolveBillingCurrency` (CH→chf, else eur); `buildSyncDeps` (per_unit → deps with sub's interval/currency; legacy → null); migrate endpoint line-item + guard logic (mocked Stripe); `/pricing` flag gating (flag on → new page, off → PricingContent).
- **Staging E2E (Stripe test keys, `NEW_BILLING_ENABLED=true`):**
  1. New signup → per-unit checkout → subscription created with correct base/additional/per-unit quantities.
  2. Add a room via the manager flow → `AddUnitConfirm` shows €current→€next → confirm → subscription quantity updated + a proration invoice item appears.
  3. Remove/archive a room → quantity decrements + proration credit, no dialog.
  4. Seeded legacy property → Billing "Switch to the new pricing" → opt-in → migrated to `per_unit`, old sub cancelled.
  5. A property with `country='CH'` → checkout subscription currency is `chf`.
- **Test setup (staging):** `NEW_BILLING_ENABLED=true` on Vercel staging (Giuseppe sets it), Stripe **test-mode** keys on staging, a seeded legacy-with-old-sub test property + a CH test property.

## Out of scope

Any production activation / flag flip / real-customer migration · email-template visual polish beyond a functional nudge · cross-currency multi-property subscriptions · retiring `/pricing-preview` and `STRIPE_PLAN_CATALOG` (happens at production go-live) · a reconcile/backstop cron for missed syncs (later).

## Open questions (resolve in plan)

- **Migrate mechanism:** direct `stripe.subscriptions.create` on the existing customer (no redirect, cleaner for an in-app opt-in) vs a Checkout Session (consistent with signup). Lean **direct create** — the customer already exists and we want a one-click in-app confirm, not a redirect. Decide at build.
- **Sync failure handling:** log + Sentry + surface a toast now; a reconcile cron is deferred. Confirm this is acceptable for staging validation.
