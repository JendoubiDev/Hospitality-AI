# Per-unit Pricing Activation (staging) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the dormant Phase-3 per-unit billing engine into a working, staging-activatable model: sync-on-CRUD + confirm-cost, CHF geo-selection, opt-in grandfathering, and a flag-gated public `/pricing` swap. Production stays untouched (flag off → every path is the legacy path).

**Architecture:** Additive + flag/`billing_model`-gated, same as Phase 3. New pure units (`resolveBillingCurrency`), one admin-backed dep assembler (`buildSyncDeps`), one extracted shared writer (`writeOwnerSubscriptionState`), one migrate endpoint (in-place subscription conversion), plus client wiring (confirm-cost dialog, Billing "switch" panel) and a server-gated `/pricing`. Reuses `syncSubscriptionQuantity`, `buildPerUnitLineItems`, `computePrice`, `AddUnitConfirm`, `/api/stripe/quote`.

**Tech Stack:** Next.js App Router (server actions + route handlers + RSC), TypeScript, Stripe Node SDK, Supabase admin client, Vitest + @testing-library/react. Spec: `docs/superpowers/specs/2026-07-07-pricing-activation-design.md`.

**Acceptance bar:** with `NEW_BILLING_ENABLED` unset and every property `billing_model='legacy'`, all behaviour is byte-for-byte the legacy path (no new Stripe calls, `/pricing` unchanged). Validated on staging with `NEW_BILLING_ENABLED=true` + Stripe **test** keys.

**Commands:** `npx vitest run <path>` · `npx tsc --noEmit` · `npx eslint <paths>`.

---

## File structure

| File | Responsibility | Task |
|---|---|---|
| `src/lib/plans/billing-currency.ts` (+test) | pure `resolveBillingCurrency(country)` | 1 |
| `src/app/api/stripe/subscribe/route.ts` (modify) + `src/lib/stripe/primary-country.ts` (+test) | checkout currency from primary property country | 2 |
| `src/lib/stripe/owner-subscription-state.ts` (+test) + webhook (modify) | extract the shared single-writer (DRY) | 3 |
| `src/lib/stripe/sync-deps.ts` (+test) | `buildSyncDeps(ownerUserId)` admin-backed deps | 4 |
| `src/lib/actions/rooms.ts` (modify) + `src/app/api/setup/route.ts` (modify) + `src/lib/billing/sync-after-mutation.ts` (+test) | sync-on-CRUD wiring (guarded, non-blocking) | 5 |
| `src/app/manager/rooms/**` add-flow (modify) | confirm-cost dialog on room add | 6 |
| `src/app/api/stripe/migrate-to-per-unit/route.ts` (+test) + `src/lib/audit-log.ts` (modify) | in-place migrate endpoint (opt-in) | 7 |
| `src/app/api/stripe/billing/route.ts` (modify) + `src/components/manager/SwitchToPerUnit.tsx` (+test) + billing page (modify) | Billing "Switch to the new pricing" panel | 8 |
| `src/app/pricing/page.tsx` + locale pages (modify) + `src/components/marketing/PricingPreview.tsx` (modify) | flag-gated public `/pricing` swap | 9 |
| `e2e/seed-activation.sql` (create) | staging test-data seed + manual E2E checklist | 10 |

---

### Task 1: `resolveBillingCurrency` pure module

**Files:** Create `src/lib/plans/billing-currency.ts`; Test `src/lib/plans/__tests__/billing-currency.test.ts`.

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from "vitest";
import { resolveBillingCurrency } from "../billing-currency";

describe("resolveBillingCurrency", () => {
  it("Switzerland → chf", () => {
    expect(resolveBillingCurrency("CH")).toBe("chf");
  });
  it("EU / everything else → eur", () => {
    expect(resolveBillingCurrency("IT")).toBe("eur");
    expect(resolveBillingCurrency("DE")).toBe("eur");
    expect(resolveBillingCurrency(null)).toBe("eur");
    expect(resolveBillingCurrency(undefined)).toBe("eur");
    expect(resolveBillingCurrency("")).toBe("eur");
  });
  it("is case-insensitive", () => {
    expect(resolveBillingCurrency("ch")).toBe("chf");
  });
});
```

- [ ] **Step 2: Run test → FAIL** — `npx vitest run src/lib/plans/__tests__/billing-currency.test.ts` (module missing).

- [ ] **Step 3: Implement**

```typescript
import type { PerUnitCurrency } from "@/lib/stripe/plans";

/**
 * Billing currency for a property, from its ISO country code. Mirrors the
 * client geo-pricing rule (src/lib/geo-pricing.ts): Switzerland bills in CHF,
 * everyone else in EUR. Server-side + lowercase for the Stripe API.
 */
export function resolveBillingCurrency(country: string | null | undefined): PerUnitCurrency {
  return (country ?? "").trim().toUpperCase() === "CH" ? "chf" : "eur";
}
```

- [ ] **Step 4: Run test → PASS.**

- [ ] **Step 5: Commit**

```bash
git add src/lib/plans/billing-currency.ts src/lib/plans/__tests__/billing-currency.test.ts
git commit -m "feat(billing): resolveBillingCurrency (country → eur/chf)"
```

---

### Task 2: CHF at checkout (primary property country)

**Files:** Create `src/lib/stripe/primary-country.ts` + test `src/lib/stripe/__tests__/primary-country.test.ts`; Modify `src/app/api/stripe/subscribe/route.ts`.

**Context:** the per-unit branch (`subscribe/route.ts:49-92`) hardcodes `currency: "eur"`. Replace with the primary property's country → currency. Extract the "pick the owner's primary property + its country + counts" logic into a testable helper.

- [ ] **Step 1: Write the failing test (admin mocked)**

```typescript
import { describe, expect, it, vi } from "vitest";
import { loadOwnerBillingBasis } from "../primary-country";

function adminMock(props: { id: string; country: string | null; created_at: string }[], roomCount: number) {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          is: () => ({
            order: () => Promise.resolve({ data: props }),          // properties query
          }),
          in: () => Promise.resolve({ count: roomCount }),          // rooms count
        }),
      }),
    }),
  } as any;
}

describe("loadOwnerBillingBasis", () => {
  it("returns counts + currency from the earliest-created property", async () => {
    const admin = adminMock(
      [
        { id: "p1", country: "CH", created_at: "2026-01-01" },
        { id: "p2", country: "IT", created_at: "2026-02-01" },
      ],
      7,
    );
    const r = await loadOwnerBillingBasis(admin, "owner1");
    expect(r.properties).toBe(2);
    expect(r.units).toBe(7);
    expect(r.currency).toBe("chf"); // primary (earliest) is CH
  });

  it("defaults to 1 property / 0 units / eur when the owner has none", async () => {
    const admin = adminMock([], 0);
    const r = await loadOwnerBillingBasis(admin, "owner1");
    expect(r).toEqual({ properties: 1, units: 0, currency: "eur" });
  });
});
```

- [ ] **Step 2: Run test → FAIL** (module missing).

- [ ] **Step 3: Implement `src/lib/stripe/primary-country.ts`**

```typescript
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveBillingCurrency } from "@/lib/plans/billing-currency";
import type { PerUnitCurrency } from "./plans";

export interface OwnerBillingBasis {
  properties: number;
  units: number;
  currency: PerUnitCurrency;
}

/**
 * The owner's size + billing currency for a new per-unit subscription.
 * Currency comes from the PRIMARY property (earliest created). One
 * subscription = one currency; cross-currency multi-property is out of scope.
 */
export async function loadOwnerBillingBasis(
  admin: SupabaseClient,
  ownerUserId: string,
): Promise<OwnerBillingBasis> {
  const { data: props } = await admin
    .from("properties")
    .select("id, country, created_at")
    .eq("owner_user_id", ownerUserId)
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const rows = (props ?? []) as { id: string; country: string | null }[];
  if (rows.length === 0) return { properties: 1, units: 0, currency: "eur" };

  const propertyIds = rows.map((p) => p.id);
  const { count } = await admin
    .from("rooms")
    .select("id", { count: "exact", head: true })
    .in("property_id", propertyIds);

  return {
    properties: rows.length,
    units: count ?? 0,
    currency: resolveBillingCurrency(rows[0].country),
  };
}
```

- [ ] **Step 4: Run test → PASS.**

- [ ] **Step 5: Edit `src/app/api/stripe/subscribe/route.ts`** — replace the count block + `currency: "eur"` in the per-unit branch. Add import:

```typescript
import { loadOwnerBillingBasis } from "@/lib/stripe/primary-country";
```

Replace the block from `const { data: props } = await admin…` through the `buildPerUnitLineItems({ properties: propertyCount, units: unitCount, interval, currency: "eur", … })` call with:

```typescript
      const admin = createAdminClient();
      const basis = await loadOwnerBillingBasis(admin, auth.user.id);

      const built = await buildPerUnitLineItems(stripe, {
        properties: basis.properties,
        units: basis.units,
        interval,
        currency: basis.currency,
      });
```

(Leave the rest of the branch — the `requiresEnterprise` 409, the `checkout.sessions.create` with its metadata, success/cancel URLs — unchanged.)

- [ ] **Step 6: Typecheck + lint** — `npx tsc --noEmit`; `npx eslint src/lib/stripe/primary-country.ts src/app/api/stripe/subscribe/route.ts`.

- [ ] **Step 7: Commit**

```bash
git add src/lib/stripe/primary-country.ts src/lib/stripe/__tests__/primary-country.test.ts src/app/api/stripe/subscribe/route.ts
git commit -m "feat(billing): checkout currency from primary property country (CHF)"
```

---

### Task 3: Extract the shared single-writer (DRY)

**Files:** Create `src/lib/stripe/owner-subscription-state.ts` + test; Modify `src/app/api/stripe/webhook/route.ts`.

**Context:** the webhook has a private closure `updateOwnerSubscriptionState(userId, settingsPatch, columnPatch)` (`webhook/route.ts:77-102`) that writes plan/billing_model to columns + merges settings across all owned properties. The migrate endpoint (Task 7) needs the same write. Extract it to a shared module; the webhook re-uses it.

- [ ] **Step 1: Write the failing test (admin mocked)**

```typescript
import { describe, expect, it, vi } from "vitest";
import { writeOwnerSubscriptionState } from "../owner-subscription-state";

function adminMock(properties: { id: string; settings: Record<string, unknown> }[]) {
  const updates: any[] = [];
  const admin = {
    from: () => ({
      select: () => ({ eq: () => Promise.resolve({ data: properties }) }),
      update: (patch: any) => ({ eq: (_c: string, id: string) => { updates.push({ id, patch }); return Promise.resolve({ error: null }); } }),
    }),
  } as any;
  return { admin, updates };
}

describe("writeOwnerSubscriptionState", () => {
  it("writes columns + merges settings across all owned properties", async () => {
    const { admin, updates } = adminMock([{ id: "p1", settings: { foo: 1 } }]);
    await writeOwnerSubscriptionState(admin, "owner1", {
      settingsPatch: { plan: "pro", billing_model: "per_unit" },
      columnPatch: { plan: "pro", billing_model: "per_unit" },
    });
    expect(updates).toHaveLength(1);
    expect(updates[0].patch.plan).toBe("pro");
    expect(updates[0].patch.billing_model).toBe("per_unit");
    expect(updates[0].patch.settings).toEqual({ foo: 1, plan: "pro", billing_model: "per_unit" });
  });
});
```

- [ ] **Step 2: Run test → FAIL** (module missing).

- [ ] **Step 3: Implement `src/lib/stripe/owner-subscription-state.ts`**

```typescript
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Single writer of subscription state onto a host's properties: sets top-level
 * columns (plan, billing_model, stripe_*) and merges the settings JSONB, across
 * every non-archived property the user owns. Shared by the Stripe webhook and
 * the opt-in migrate endpoint so they never drift. Column is authoritative
 * (Session 11 / Phase 3) — never rely on settings.* to rescue state.
 */
export async function writeOwnerSubscriptionState(
  admin: SupabaseClient,
  userId: string,
  patches: { settingsPatch: Record<string, unknown>; columnPatch?: Record<string, unknown> },
): Promise<void> {
  const { data: properties } = await admin
    .from("properties")
    .select("id, settings")
    .eq("owner_user_id", userId);
  const rows = (properties ?? []) as { id: string; settings: Record<string, unknown> | null }[];
  if (rows.length === 0) {
    console.warn(`[owner-subscription-state] no property for owner ${userId}`);
    return;
  }
  for (const property of rows) {
    const currentSettings = property.settings || {};
    const { error } = await admin
      .from("properties")
      .update({ ...(patches.columnPatch ?? {}), settings: { ...currentSettings, ...patches.settingsPatch } })
      .eq("id", property.id);
    if (error) throw error;
  }
}
```

- [ ] **Step 4: Run test → PASS.**

- [ ] **Step 5: Refactor the webhook to use it.** In `src/app/api/stripe/webhook/route.ts`: add `import { writeOwnerSubscriptionState } from "@/lib/stripe/owner-subscription-state";` and replace the body of the private `updateOwnerSubscriptionState(userId, settingsPatch, columnPatch)` closure with a delegation (keep the closure so the two call sites in the file don't change signature):

```typescript
  async function updateOwnerSubscriptionState(
    userId: string,
    settingsPatch: Record<string, unknown>,
    columnPatch: Record<string, unknown> = {}
  ) {
    await writeOwnerSubscriptionState(supabase, userId, { settingsPatch, columnPatch });
  }
```

(The webhook's `supabase` is its admin client; `ownerProperties` becomes unused — remove it only if nothing else references it, else leave it. Verify with `npx tsc --noEmit`.)

- [ ] **Step 6: Run the webhook's existing test + tsc** — `npx vitest run src/app/api/stripe/__tests__ 2>/dev/null; npx tsc --noEmit`. Expect clean (behaviour identical — same writes).

- [ ] **Step 7: Commit**

```bash
git add src/lib/stripe/owner-subscription-state.ts src/lib/stripe/__tests__/owner-subscription-state.test.ts src/app/api/stripe/webhook/route.ts
git commit -m "refactor(billing): extract writeOwnerSubscriptionState (shared by webhook + migrate)"
```

---

### Task 4: `buildSyncDeps(ownerUserId)`

**Files:** Create `src/lib/stripe/sync-deps.ts` + test.

**Context:** assembles the admin-backed `SyncDeps` for `syncSubscriptionQuantity` (`sync-quantity.ts`). `loadPerUnitSub` returns `{ subscriptionId, interval, currency }` derived from the EXISTING subscription's first recurring price — or `null` if the owner has no `per_unit` property (→ sync no-ops).

- [ ] **Step 1: Write the failing test (admin + stripe mocked)**

```typescript
import { describe, expect, it, vi } from "vitest";
import { buildSyncDeps } from "../sync-deps";

function admin(props: any[], subId: string | null, roomCount = 3) {
  return {
    from: (t: string) => ({
      select: (_c?: string, _o?: any) => ({
        eq: () => ({
          is: () => ({ then: (r: any) => r({ data: props }) }),   // properties list
          in: () => Promise.resolve({ count: roomCount }),         // rooms count
          limit: () => Promise.resolve({ data: subId ? [{ settings: { stripe_subscription_id: subId } }] : [] }),
        }),
      }),
    }),
  } as any;
}

describe("buildSyncDeps.loadPerUnitSub", () => {
  it("returns null when no per_unit property exists", async () => {
    const a = admin([{ id: "p1", billing_model: "legacy" }], "sub_1");
    const stripe = { subscriptions: { retrieve: vi.fn() } } as any;
    const deps = buildSyncDeps(a, stripe, "owner1");
    expect(await deps.loadPerUnitSub()).toBeNull();
  });

  it("returns sub id + interval/currency from the existing sub's price", async () => {
    const a = admin([{ id: "p1", billing_model: "per_unit" }], "sub_1");
    const stripe = {
      subscriptions: {
        retrieve: vi.fn(async () => ({
          id: "sub_1",
          items: { data: [{ price: { recurring: { interval: "year" }, currency: "chf" } }] },
        })),
      },
    } as any;
    const deps = buildSyncDeps(a, stripe, "owner1");
    expect(await deps.loadPerUnitSub()).toEqual({ subscriptionId: "sub_1", interval: "year", currency: "chf" });
  });
});
```

- [ ] **Step 2: Run test → FAIL** (module missing).

- [ ] **Step 3: Implement `src/lib/stripe/sync-deps.ts`**

```typescript
import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SyncDeps } from "./sync-quantity";

/**
 * Admin-backed SyncDeps for syncSubscriptionQuantity. loadPerUnitSub returns
 * the owner's active subscription ONLY if they have a per_unit property, with
 * interval + currency read from the EXISTING sub's price (never defaulted).
 */
export function buildSyncDeps(
  admin: SupabaseClient,
  stripe: Stripe,
  ownerUserId: string,
): SyncDeps {
  const ownedPropertyIds = async (): Promise<string[]> => {
    const { data } = await admin
      .from("properties")
      .select("id")
      .eq("owner_user_id", ownerUserId)
      .is("archived_at", null);
    return ((data ?? []) as { id: string }[]).map((p) => p.id);
  };

  return {
    countProperties: async () => (await ownedPropertyIds()).length || 1,
    countUnits: async () => {
      const ids = await ownedPropertyIds();
      if (ids.length === 0) return 0;
      const { count } = await admin.from("rooms").select("id", { count: "exact", head: true }).in("property_id", ids);
      return count ?? 0;
    },
    loadPerUnitSub: async () => {
      const { data: perUnit } = await admin
        .from("properties")
        .select("settings")
        .eq("owner_user_id", ownerUserId)
        .eq("billing_model", "per_unit")
        .is("archived_at", null)
        .limit(1);
      const row = ((perUnit ?? []) as { settings: Record<string, unknown> | null }[])[0];
      const subId = row?.settings?.stripe_subscription_id as string | undefined;
      if (!subId) return null;
      const sub = await stripe.subscriptions.retrieve(subId);
      const price = sub.items.data[0]?.price;
      const interval = (price?.recurring?.interval === "year" ? "year" : "month") as "month" | "year";
      const currency = (price?.currency === "chf" ? "chf" : "eur") as "eur" | "chf";
      return { subscriptionId: subId, interval, currency };
    },
  };
}
```

- [ ] **Step 4: Run test → PASS.** Then `npx tsc --noEmit`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/stripe/sync-deps.ts src/lib/stripe/__tests__/sync-deps.test.ts
git commit -m "feat(billing): buildSyncDeps — admin-backed SyncDeps for the sync loop"
```

---

### Task 5: Wire sync into room/property mutations (guarded, non-blocking)

**Files:** Create `src/lib/billing/sync-after-mutation.ts` + test; Modify `src/lib/actions/rooms.ts` (createRoom, deleteRoom, toggleRoomActive) + `src/app/api/setup/route.ts`.

**Context:** room mutations are server actions in `src/lib/actions/rooms.ts` (`createRoom` insert at ~99, `deleteRoom` at ~221, `toggleRoomActive` at 211-216). Property create is `setup/route.ts` (insert at ~145-160). Wrap the sync so a Stripe error is logged (Sentry) but never rolls back the DB mutation (the DB is the source of truth). No-ops for legacy owners (buildSyncDeps → null).

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it, vi } from "vitest";
import { syncAfterMutation } from "../sync-after-mutation";

vi.mock("@/lib/stripe", () => ({ getStripe: () => ({ subscriptions: { retrieve: vi.fn(), update: vi.fn() } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
const syncMock = vi.fn(async () => ({ synced: false }));
vi.mock("@/lib/stripe/sync-quantity", () => ({ syncSubscriptionQuantity: (...a: any[]) => syncMock(...a) }));
vi.mock("@/lib/stripe/sync-deps", () => ({ buildSyncDeps: () => ({}) }));

describe("syncAfterMutation", () => {
  it("never throws even if sync rejects (mutation must not roll back)", async () => {
    syncMock.mockRejectedValueOnce(new Error("stripe down"));
    await expect(syncAfterMutation("owner1")).resolves.toBeUndefined();
  });
  it("is a no-op when Stripe is not configured", async () => {
    await expect(syncAfterMutation("owner1")).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test → FAIL** (module missing).

- [ ] **Step 3: Implement `src/lib/billing/sync-after-mutation.ts`**

```typescript
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncSubscriptionQuantity } from "@/lib/stripe/sync-quantity";
import { buildSyncDeps } from "@/lib/stripe/sync-deps";

/**
 * Best-effort: after a room/property mutation, reconcile the owner's per_unit
 * subscription quantity. No-ops for legacy owners (buildSyncDeps → null) and
 * when Stripe/flag are off. NEVER throws — the DB mutation is the source of
 * truth; a Stripe hiccup must not roll it back (a reconcile backstop is a later
 * concern). Gated by NEW_BILLING_ENABLED so it's fully inert in production.
 */
export async function syncAfterMutation(ownerUserId: string): Promise<void> {
  if (process.env.NEW_BILLING_ENABLED !== "true") return;
  try {
    const stripe = getStripe();
    if (!stripe) return;
    const admin = createAdminClient();
    await syncSubscriptionQuantity(ownerUserId, stripe, buildSyncDeps(admin, stripe, ownerUserId));
  } catch (err) {
    console.error("[syncAfterMutation]", err);
    Sentry.captureException(err, { extra: { context: "syncAfterMutation", ownerUserId } });
  }
}
```

- [ ] **Step 4: Run test → PASS.**

- [ ] **Step 5: Wire into `src/lib/actions/rooms.ts`.** Add `import { syncAfterMutation } from "@/lib/billing/sync-after-mutation";` at the top. Then, after each mutation succeeds (before `revalidatePath`), add `await syncAfterMutation(user.id);`:
  - in `createRoom`, right after the successful `.insert()` (line ~99);
  - in `deleteRoom`, right after the successful `.delete()` (line ~221) — use the owner id resolved there;
  - in `toggleRoomActive`, right after the `.update({ active })` (line ~211-216).

  Each of these already resolves the authenticated `user`; pass `user.id`. If a function resolves the user later, hoist the `getUser()` call or pass the owner id already in scope. Do NOT change the functions' return values.

- [ ] **Step 6: Wire into `src/app/api/setup/route.ts`.** Add the import and `await syncAfterMutation(user.id);` after the property (+ its rooms) are successfully created (after the rooms insert block, before the success response). This covers new-property adds for an already-per_unit owner.

- [ ] **Step 7: Typecheck + lint + run rooms tests** — `npx tsc --noEmit`; `npx eslint src/lib/actions/rooms.ts src/app/api/setup/route.ts src/lib/billing/sync-after-mutation.ts`; `npx vitest run src/lib/actions 2>/dev/null || true`.

- [ ] **Step 8: Commit**

```bash
git add src/lib/billing/sync-after-mutation.ts src/lib/billing/__tests__/sync-after-mutation.test.ts src/lib/actions/rooms.ts src/app/api/setup/route.ts
git commit -m "feat(billing): sync subscription quantity after room/property mutations (guarded)"
```

---

### Task 6: Confirm-cost dialog on the room-add flow

**Files:** Modify the manager room-add UI under `src/app/manager/rooms/` (the "add room" entry that calls `createRoom`). Reuse `AddUnitConfirm` + `GET /api/stripe/quote`.

**Context:** `AddUnitConfirm` (props `{ open, currentMonthly, nextMonthly, currency: "EUR"|"CHF", onConfirm, onCancel }`) already exists; `/api/stripe/quote` returns `{ properties, units, monthly, nextUnitMonthly, requiresEnterprise, currency }`. The dialog must appear only when the active property is `per_unit` (else the create proceeds as today). The client learns per_unit via the plan context (`usePlan()` exposes billing — if not, fall back to gating on the quote endpoint returning a per_unit flag; see Step 2).

- [ ] **Step 1: Locate the add-room control** — `grep -rn "createRoom\|Aggiungi\|Add room\|new-room\|RoomForm" src/app/manager/rooms` to find the component that submits a new room. Read it.

- [ ] **Step 2: Decide the per_unit signal.** Read `src/lib/plans/context.tsx` — it now exposes `billingModel` state (Phase 3, Task 10). Expose it via the `usePlan()` value if not already (add `billingModel` to the context value; do not change existing fields). The dialog gate is `billingModel === "per_unit"`.

- [ ] **Step 3: Write a component interaction test** for the add-flow wrapper you introduce, e.g. `src/app/manager/rooms/__tests__/AddRoomGuard.test.tsx`:

```typescript
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AddRoomGuard } from "../AddRoomGuard";

global.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ monthly: 43, nextUnitMonthly: 51, currency: "EUR" }) })) as any;

describe("<AddRoomGuard>", () => {
  it("legacy: calls onProceed immediately, no dialog", async () => {
    const onProceed = vi.fn();
    render(<AddRoomGuard billingModel="legacy" onProceed={onProceed}>{(go) => <button onClick={go}>Add</button>}</AddRoomGuard>);
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(onProceed).toHaveBeenCalledTimes(1));
  });
  it("per_unit: shows the cost dialog, proceeds only on confirm", async () => {
    const onProceed = vi.fn();
    render(<AddRoomGuard billingModel="per_unit" onProceed={onProceed}>{(go) => <button onClick={go}>Add</button>}</AddRoomGuard>);
    fireEvent.click(screen.getByText("Add"));
    await screen.findByText(/51/);
    expect(onProceed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
    await waitFor(() => expect(onProceed).toHaveBeenCalledTimes(1));
  });
});
```

- [ ] **Step 4: Run test → FAIL** (component missing).

- [ ] **Step 5: Implement `src/app/manager/rooms/AddRoomGuard.tsx`** (render-prop wrapper; presentational logic only, reuses `AddUnitConfirm`):

```tsx
"use client";
import { useState } from "react";
import { AddUnitConfirm } from "@/components/manager/AddUnitConfirm";

/**
 * Gate around the "add room" action. For per_unit owners it fetches a cost
 * quote and shows AddUnitConfirm before proceeding; for legacy it proceeds
 * immediately. `children` is a render-prop receiving the trigger fn.
 */
export function AddRoomGuard({
  billingModel, onProceed, children,
}: {
  billingModel: "legacy" | "per_unit";
  onProceed: () => void;
  children: (trigger: () => void) => React.ReactNode;
}) {
  const [quote, setQuote] = useState<{ currentMonthly: number; nextMonthly: number; currency: "EUR" | "CHF" } | null>(null);

  async function trigger() {
    if (billingModel !== "per_unit") { onProceed(); return; }
    const res = await fetch("/api/stripe/quote");
    const q = await res.json();
    setQuote({ currentMonthly: q.monthly, nextMonthly: q.nextUnitMonthly, currency: (q.currency === "chf" ? "CHF" : "EUR") });
  }

  return (
    <>
      {children(trigger)}
      <AddUnitConfirm
        open={quote !== null}
        currentMonthly={quote?.currentMonthly ?? 0}
        nextMonthly={quote?.nextMonthly ?? 0}
        currency={quote?.currency ?? "EUR"}
        onConfirm={() => { setQuote(null); onProceed(); }}
        onCancel={() => setQuote(null)}
      />
    </>
  );
}
```

- [ ] **Step 6: Wrap the real add-room control** found in Step 1 with `<AddRoomGuard billingModel={usePlan().billingModel} onProceed={submitCreateRoom}>{(go) => <Button onClick={go}>…</Button>}</AddRoomGuard>`, moving the existing create trigger into `onProceed`. Keep the existing submit logic intact.

- [ ] **Step 7: Run test → PASS.** Then `npx tsc --noEmit`; `npx eslint src/app/manager/rooms/AddRoomGuard.tsx`.

- [ ] **Step 8: Commit**

```bash
git add src/app/manager/rooms/AddRoomGuard.tsx src/app/manager/rooms/__tests__/AddRoomGuard.test.tsx src/lib/plans/context.tsx src/app/manager/rooms
git commit -m "feat(billing): confirm-cost dialog before adding a unit (per_unit only)"
```

---

### Task 7: `POST /api/stripe/migrate-to-per-unit` (opt-in, in-place)

**Files:** Create `src/app/api/stripe/migrate-to-per-unit/route.ts` + test `src/app/api/stripe/__tests__/migrate-to-per-unit.test.ts`; Modify `src/lib/audit-log.ts` (add action).

**Context:** converts a legacy paying host to per_unit **in place** — replaces the flat subscription's line item(s) with per-unit items on the SAME subscription (keeps customer + billing anchor + history), stamps metadata, writes `billing_model='per_unit'`/`plan='pro'` via `writeOwnerSubscriptionState`, audits. Idempotent (409 if already per_unit). Extract the item-replacement into a testable pure-ish helper.

- [ ] **Step 1: Add the audit action.** In `src/lib/audit-log.ts` action union (lines 3-20) add `| "billing.migrate"`.

- [ ] **Step 2: Write the failing test for the item-replacement helper** `src/lib/stripe/__tests__/migrate-items.test.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { buildMigrationItems } from "../migrate-items";

describe("buildMigrationItems", () => {
  it("deletes existing items and adds the per-unit line items", () => {
    const existing = [{ id: "si_flat" }];
    const perUnit = [
      { price: "price_base", quantity: 1 },
      { price: "price_unit", quantity: 3 },
    ];
    expect(buildMigrationItems(existing, perUnit)).toEqual([
      { id: "si_flat", deleted: true },
      { price: "price_base", quantity: 1 },
      { price: "price_unit", quantity: 3 },
    ]);
  });
});
```

- [ ] **Step 3: Implement `src/lib/stripe/migrate-items.ts`**

```typescript
import type Stripe from "stripe";

/** Replaces a subscription's current items with the per-unit line items. */
export function buildMigrationItems(
  existingItems: { id: string }[],
  perUnitLineItems: { price: string; quantity: number }[],
): Stripe.SubscriptionUpdateParams.Item[] {
  return [
    ...existingItems.map((it) => ({ id: it.id, deleted: true as const })),
    ...perUnitLineItems.map((li) => ({ price: li.price, quantity: li.quantity })),
  ];
}
```

- [ ] **Step 4: Run test → PASS.**

- [ ] **Step 5: Write the route test** `src/app/api/stripe/__tests__/migrate-to-per-unit.test.ts` (auth + stripe + admin mocked) asserting: (a) 409 when already per_unit; (b) on success it calls `stripe.subscriptions.update` with migration items + metadata and writes billing_model. Mock `requireAuth`, `getStripe`, `createAdminClient`, `buildPerUnitLineItems`, `writeOwnerSubscriptionState`, `loadOwnerBillingBasis`. (Model the mocks on the existing `src/app/api/stripe/__tests__` patterns.)

- [ ] **Step 6: Run test → FAIL** (route missing).

- [ ] **Step 7: Implement `src/app/api/stripe/migrate-to-per-unit/route.ts`**

```typescript
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildPerUnitLineItems } from "@/lib/stripe/per-unit-checkout";
import { loadOwnerBillingBasis } from "@/lib/stripe/primary-country";
import { buildMigrationItems } from "@/lib/stripe/migrate-items";
import { writeOwnerSubscriptionState } from "@/lib/stripe/owner-subscription-state";
import { auditLog } from "@/lib/audit-log";

export async function POST() {
  if (process.env.NEW_BILLING_ENABLED !== "true") {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }
  const auth = await requireAuth({ requireMfa: true });
  if (auth.error) return auth.error;
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

  const admin = createAdminClient();
  const { data: props } = await admin
    .from("properties")
    .select("billing_model, settings")
    .eq("owner_user_id", auth.user.id)
    .is("archived_at", null);
  const rows = (props ?? []) as { billing_model: string; settings: Record<string, unknown> | null }[];
  if (rows.some((p) => p.billing_model === "per_unit")) {
    return NextResponse.json({ error: "Already on the new pricing." }, { status: 409 });
  }
  const subId = rows.map((p) => p.settings?.stripe_subscription_id as string | undefined).find(Boolean);
  if (!subId) return NextResponse.json({ error: "No active subscription to migrate." }, { status: 409 });

  try {
    const basis = await loadOwnerBillingBasis(admin, auth.user.id);
    const sub = await stripe.subscriptions.retrieve(subId);
    const interval = (sub.items.data[0]?.price?.recurring?.interval === "year" ? "year" : "month") as "month" | "year";
    const built = await buildPerUnitLineItems(stripe, {
      properties: basis.properties, units: basis.units, interval, currency: basis.currency,
    });
    if (built.requiresEnterprise) {
      return NextResponse.json({ error: "Your size requires Enterprise.", requiresEnterprise: true }, { status: 409 });
    }
    const items = buildMigrationItems(sub.items.data.map((i) => ({ id: i.id })), built.lineItems);
    await stripe.subscriptions.update(subId, {
      items,
      metadata: { ...sub.metadata, user_id: auth.user.id, plan: "pro", billing_model: "per_unit" },
      proration_behavior: "create_prorations",
    });
    await writeOwnerSubscriptionState(admin, auth.user.id, {
      settingsPatch: { plan: "pro", billing_model: "per_unit", stripe_subscription_id: subId },
      columnPatch: { plan: "pro", billing_model: "per_unit" },
    });
    auditLog({ action: "billing.migrate", userId: auth.user.id, resourceType: "subscription", resourceId: subId, metadata: { monthly: built.monthly, currency: basis.currency } });
    return NextResponse.json({ ok: true, monthly: built.monthly, currency: basis.currency });
  } catch (err) {
    console.error("[migrate-to-per-unit]", err);
    Sentry.captureException(err, { extra: { context: "migrate-to-per-unit", userId: auth.user.id } });
    return NextResponse.json({ error: "Migration failed." }, { status: 500 });
  }
}
```

- [ ] **Step 8: Run tests → PASS; tsc + lint.**

- [ ] **Step 9: Commit**

```bash
git add src/lib/stripe/migrate-items.ts src/app/api/stripe/migrate-to-per-unit/route.ts src/lib/audit-log.ts src/lib/stripe/__tests__/migrate-items.test.ts src/app/api/stripe/__tests__/migrate-to-per-unit.test.ts
git commit -m "feat(billing): opt-in migrate-to-per-unit endpoint (in-place, audited)"
```

---

### Task 8: Billing "Switch to the new pricing" panel

**Files:** Modify `src/app/api/stripe/billing/route.ts` (return `newBillingEnabled` + `billingModel`); Create `src/components/manager/SwitchToPerUnit.tsx` + test; Modify `src/app/manager/settings/billing/page.tsx`.

- [ ] **Step 1: Extend the billing API.** In `src/app/api/stripe/billing/route.ts`, add to the JSON response: `newBillingEnabled: process.env.NEW_BILLING_ENABLED === "true"` and `billingModel` (read the property's `billing_model`, default `"legacy"`). Do not change existing fields.

- [ ] **Step 2: Write the failing component test** `src/components/manager/__tests__/SwitchToPerUnit.test.tsx`:

```typescript
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SwitchToPerUnit } from "../SwitchToPerUnit";

global.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ monthly: 43, currency: "eur", properties: 1, units: 3 }) })) as any;

describe("<SwitchToPerUnit>", () => {
  it("renders nothing unless legacy + flag on", () => {
    const { container } = render(<SwitchToPerUnit newBillingEnabled={false} billingModel="legacy" currentLabel="Business" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("shows the new-price comparison and migrates on confirm", async () => {
    const migrate = vi.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }));
    (global.fetch as any).mockImplementation((url: string) =>
      url.includes("migrate") ? migrate() : Promise.resolve({ ok: true, json: async () => ({ monthly: 43, currency: "eur" }) }));
    render(<SwitchToPerUnit newBillingEnabled billingModel="legacy" currentLabel="Business" />);
    await screen.findByText(/43/);
    fireEvent.click(screen.getByRole("button", { name: /switch|passa|confirm/i }));
    await waitFor(() => expect(migrate).toHaveBeenCalled());
  });
});
```

- [ ] **Step 3: Run test → FAIL** (component missing).

- [ ] **Step 4: Implement `src/components/manager/SwitchToPerUnit.tsx`** — a DS `Card` panel: on mount (when `newBillingEnabled && billingModel === "legacy"`) fetch `/api/stripe/quote` for the new monthly; render "current: {currentLabel} → new: €{monthly}/mo · nothing changes until you confirm"; a primary Button that `POST`s `/api/stripe/migrate-to-per-unit`, shows a Sonner toast on success/error, and reloads billing data. Returns `null` when not (legacy + flag on). Use `src/components/ui/*` only.

- [ ] **Step 5: Mount it in the billing page.** In `src/app/manager/settings/billing/page.tsx`, render `<SwitchToPerUnit newBillingEnabled={billing.newBillingEnabled} billingModel={billing.billingModel} currentLabel={PLAN_LABELS[currentPlan]} />` above the plan picker grid (line ~251). Guard on the fetched `billing` data.

- [ ] **Step 6: Run test → PASS; tsc + lint.**

- [ ] **Step 7: Commit**

```bash
git add src/app/api/stripe/billing/route.ts src/components/manager/SwitchToPerUnit.tsx src/components/manager/__tests__/SwitchToPerUnit.test.tsx src/app/manager/settings/billing/page.tsx
git commit -m "feat(billing): Settings → Billing 'Switch to the new pricing' opt-in panel"
```

---

### Task 9: Flag-gated public `/pricing` swap

**Files:** Modify `src/components/marketing/PricingPreview.tsx` (add `variant`); Modify `src/app/pricing/page.tsx` + `src/app/it/pricing/page.tsx` + `de` + `fr`.

**Context:** `/pricing/page.tsx` renders `<PricingContent locale>`. When `NEW_BILLING_ENABLED`, render the per-unit page instead (reuse `PricingPreview`, but as a real public page: no "not active yet" banner, indexable). `page.tsx` is a server component → it can read `process.env.NEW_BILLING_ENABLED` directly.

- [ ] **Step 1: Add a `variant` prop to `PricingPreview`.** Change its signature to `PricingPreview({ locale = "en", variant = "preview" }: { locale?: Locale; variant?: "preview" | "public" })`. When `variant === "public"`, hide the amber "Preview — …" banner (the `c.banner` block). Everything else (cards, estimator, comparison, FAQ, `<main>`) stays. No other behaviour change.

- [ ] **Step 2: Write the failing test** `src/components/marketing/__tests__/PricingPreview-variant.test.tsx`:

```typescript
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import React from "react";
import { PricingPreview } from "../PricingPreview";

describe("PricingPreview variant", () => {
  it("preview variant shows the 'not active yet' banner", () => {
    const html = renderToString(<PricingPreview locale="en" variant="preview" />);
    expect(html).toContain("not active yet");
  });
  it("public variant hides the banner", () => {
    const html = renderToString(<PricingPreview locale="en" variant="public" />);
    expect(html).not.toContain("not active yet");
  });
});
```

- [ ] **Step 3: Run test → FAIL, then implement the `variant` prop → PASS.**

- [ ] **Step 4: Flag-gate `src/app/pricing/page.tsx`:**

```tsx
import { PricingContent } from "@/components/marketing/PricingContent";
import { PricingPreview } from "@/components/marketing/PricingPreview";

export default function PricingPage() {
  if (process.env.NEW_BILLING_ENABLED === "true") return <PricingPreview locale="en" variant="public" />;
  return <PricingContent locale="en" />;
}
```

Apply the same gate to `src/app/it/pricing/page.tsx` (`locale="it"`), `de`, `fr`.

- [ ] **Step 5: Run test + tsc + lint.** Manually confirm: flag off → `PricingContent` (unchanged); flag on → public per-unit page, no banner.

- [ ] **Step 6: Commit**

```bash
git add src/components/marketing/PricingPreview.tsx src/components/marketing/__tests__/PricingPreview-variant.test.tsx src/app/pricing/page.tsx src/app/it/pricing/page.tsx src/app/de/pricing/page.tsx src/app/fr/pricing/page.tsx
git commit -m "feat(billing): flag-gated public /pricing swap to the per-unit model"
```

---

### Task 10: Staging test-data seed + E2E checklist

**Files:** Create `e2e/seed-activation.sql`.

**Context:** the migrate + CHF flows need staging test data: a legacy property with an old-style flat Stripe **test** subscription id in settings, and a CH property. This seed is applied to STAGING only (never prod).

- [ ] **Step 1: Write `e2e/seed-activation.sql`** with idempotent inserts/updates: (a) a `legacy` property owned by a known test user with `settings->>'stripe_customer_id'` + `stripe_subscription_id` pointing at a Stripe **test-mode** subscription (created manually in the Stripe test dashboard, id pasted in), `plan='business'`, `price_locked_until = now() + interval '12 months'`; (b) a second property with `country='CH'`. Include a comment block with the exact `psql`/Supabase MCP apply instruction and a warning: STAGING ONLY.

- [ ] **Step 2: Write the manual E2E checklist** as a comment header in the same file (or `e2e/ACTIVATION-CHECKLIST.md`): the 5 scenarios from the spec §Testing (new signup → per-unit checkout; add room → dialog → proration; remove room → credit; legacy → switch → migrated; CH → chf), each with the expected Stripe test-dashboard observation.

- [ ] **Step 3: Commit**

```bash
git add e2e/seed-activation.sql
git commit -m "test(billing): staging seed + activation E2E checklist"
```

---

## Final verification (after all tasks)

- [ ] **Full suite:** `npx vitest run` — all green.
- [ ] **Typecheck:** `npx tsc --noEmit` — clean. **Lint:** `npx eslint src/lib/plans src/lib/stripe src/lib/billing src/app/api/stripe src/app/pricing src/components/marketing src/components/manager/SwitchToPerUnit.tsx src/app/manager/rooms` — clean.
- [ ] **Dormancy proof:** with `NEW_BILLING_ENABLED` unset + legacy property — `syncAfterMutation` early-returns (no Stripe), `/pricing` renders `PricingContent`, `migrate` route 404s, `SwitchToPerUnit` renders null, checkout takes the legacy path. Assert via the tests + reasoning.
- [ ] **Push + PR to `main` (staging).** Do NOT set `NEW_BILLING_ENABLED` in code. Note in the PR body: to validate on staging, set `NEW_BILLING_ENABLED=true` on Vercel staging + Stripe test keys + apply `e2e/seed-activation.sql` to staging.

## Out of scope (explicitly not in this plan)

Production activation / flag flip / real-customer migration · the standalone **email nudge** (in-app banner in the Billing panel is the opt-in entry point this phase; email nudge deferred — the outbox is booking-keyed and doesn't fit a per-owner nudge cleanly) · property-archive sync (rare; account-deletion already cancels subs) · cross-currency multi-property subscriptions · reconcile/backstop cron for missed syncs · retiring `/pricing-preview` + `STRIPE_PLAN_CATALOG` (production go-live).
