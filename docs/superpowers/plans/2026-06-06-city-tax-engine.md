# City Tax Engine (Kurtaxe / Tassa di soggiorno) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A property can configure a per-person/per-night tourist tax (adult + child rates) that is computed once by a shared pure module, shown in the widget (charged online or flagged "pay on arrival" per the host's toggle), snapshotted on the booking, charged via Stripe when online, surfaced in emails/manager UI, and aggregated into a monthly person-nights report.

**Architecture:** Config lives in `properties.settings.city_tax` (jsonb — no schema change for config). The computed amount is snapshotted at booking time into two new `bookings` columns (`city_tax_amount`, `city_tax_collect`, migration 100, which also extends the `submit_booking` RPC). One pure module `src/lib/pricing/city-tax.ts` is the single source of the math, used by widget display, server booking creation, and the monthly report. When `collect=online` the tax is INSIDE `bookings.total` (it's money the guest pays) and added as a Stripe line item; when `onsite` it's excluded from totals and shown as an amber notice everywhere.

**Tech Stack:** Next.js App Router, Supabase (Postgres + plpgsql RPC), Stripe Checkout, Vitest, existing `formatMoney`/`currencyFor` plumbing (CHF sub-project 1).

**Spec:** `docs/superpowers/specs/2026-06-06-swiss-market-design.md` (sub-project 3; UX decisions 1-3, 7). The engine is generic — IT properties get it too (tassa di soggiorno).

**Out of scope (v1):** commune-rate database (host types their rate), per-room overrides, manual-booking server-side tax computation (the manual API trusts the manager's total today — unchanged; manual bookings snapshot `city_tax_amount = NULL` and are excluded from the report with a note), calendar-extend flow, age-based child exemptions beyond the existing adults/children split (we tax the widget's `children` count at `child_rate`, default 0 = exempt; real ages are not collected).

**Conventions:** repo root paths; commit after every task; worktree per session memory.

---

### Task 1: Migration 100 — booking snapshot columns + `submit_booking` v18

**Files:**
- Create: `supabase/migrations/100_city_tax.sql`
- Modify: `src/lib/supabase/database.types.ts` (bookings Row type — find the bookings section and add the two fields next to `late_checkin_fee`)

- [ ] **Step 1: Write the migration**

```sql
-- 100_city_tax.sql
-- City tax (Kurtaxe / tassa di soggiorno) — spec 2026-06-06, sub-project 3.
-- Config lives in properties.settings.city_tax (jsonb); the computed amount is
-- snapshotted here at booking time so reports/receipts never re-derive it from
-- mutable settings. collect='online'  → amount is included in bookings.total
-- and charged via Stripe; collect='onsite' → excluded from total, due at arrival.

alter table bookings
  add column if not exists city_tax_amount numeric(10,2),
  add column if not exists city_tax_collect text
    check (city_tax_collect in ('online', 'onsite'));

comment on column bookings.city_tax_amount is
  'Tourist tax snapshot computed at booking time (adult_rate*adults + child_rate*children, per night). NULL = no tax configured / pre-feature / manual booking.';
comment on column bookings.city_tax_collect is
  'How the tax is collected: online (inside total, charged via Stripe) or onsite (excluded from total, due at arrival). NULL when city_tax_amount is NULL.';

-- Extend submit_booking: drop the 16-arg overload and recreate with the two
-- city-tax params (DEFAULTed, so PostgREST named-param calls without them
-- still resolve). Body mirrors 062 (extensions.gen_random_bytes qualifier,
-- SECURITY DEFINER, locked search_path).
DROP FUNCTION IF EXISTS public.submit_booking(
  uuid, uuid, date, date, numeric, jsonb, boolean, numeric, numeric,
  timestamp with time zone, jsonb, jsonb, text, integer, integer, integer
);

CREATE OR REPLACE FUNCTION public.submit_booking(
  p_room_id uuid,
  p_guest_id uuid,
  p_check_in date,
  p_check_out date,
  p_total numeric,
  p_extras jsonb,
  p_has_balance boolean,
  p_deposit_amount numeric,
  p_balance_amount numeric,
  p_balance_due_at timestamp with time zone,
  p_payment_policy_snapshot jsonb,
  p_cancellation_policy_snapshot jsonb,
  p_pay_method text,
  p_adults integer DEFAULT 2,
  p_children integer DEFAULT 0,
  p_children_under_age_count integer DEFAULT 0,
  p_city_tax_amount numeric DEFAULT NULL,
  p_city_tax_collect text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_booking_id  uuid;
  v_booking_ref text;
BEGIN
  v_booking_ref := 'CS-' || upper(encode(extensions.gen_random_bytes(4), 'hex'));

  INSERT INTO bookings (
    booking_ref, room_id, guest_id, check_in, check_out,
    total, paid, extras, channel, status,
    cancellation_policy_snapshot, payment_policy_snapshot,
    adults, children, children_under_age_count,
    city_tax_amount, city_tax_collect
  ) VALUES (
    v_booking_ref, p_room_id, p_guest_id, p_check_in, p_check_out,
    p_total, 0, p_extras, 'direct', 'pending',
    p_cancellation_policy_snapshot, p_payment_policy_snapshot,
    p_adults, p_children, p_children_under_age_count,
    p_city_tax_amount, p_city_tax_collect
  )
  RETURNING id INTO v_booking_id;

  IF p_has_balance THEN
    INSERT INTO payments (booking_id, amount, kind, status, method)
      VALUES (v_booking_id, p_deposit_amount, 'deposit', 'scheduled', p_pay_method);
    INSERT INTO payments (booking_id, amount, kind, status, method, due_at)
      VALUES (v_booking_id, p_balance_amount, 'balance', 'scheduled', p_pay_method, p_balance_due_at);
  ELSE
    INSERT INTO payments (booking_id, amount, kind, status, method)
      VALUES (v_booking_id, p_deposit_amount, 'full', 'scheduled', p_pay_method);
  END IF;

  RETURN jsonb_build_object('booking_id', v_booking_id, 'booking_ref', v_booking_ref);
END;
$function$;

-- Mirror the grant posture of migration 069 (no PUBLIC/anon execute).
REVOKE ALL ON FUNCTION public.submit_booking(
  uuid, uuid, date, date, numeric, jsonb, boolean, numeric, numeric,
  timestamp with time zone, jsonb, jsonb, text, integer, integer, integer,
  numeric, text
) FROM PUBLIC, anon;
```

Before finalizing, read `supabase/migrations/069_revoke_submit_booking_public.sql` and copy its exact GRANT/REVOKE statements for the new signature (it may also grant to `service_role` explicitly — replicate precisely).

- [ ] **Step 2: Apply to staging** (project `agtahelcbqaqhwaqqius` — NOT production `ffprvxvsjvaswwmzeizx`) via Supabase MCP `apply_migration`, name `city_tax`.

- [ ] **Step 3: Verify** via `execute_sql` on staging:

```sql
select column_name from information_schema.columns where table_name='bookings' and column_name like 'city_tax%';
select count(*) from pg_proc where proname='submit_booking';
```
Expected: 2 columns; proc count unchanged vs before +0 (the 16-arg was dropped, 18-arg created — count the overloads before and after; net 0).

- [ ] **Step 4: TS types** — in `src/lib/supabase/database.types.ts`, bookings Row/Insert/Update types gain:

```typescript
city_tax_amount: number | null;
city_tax_collect: "online" | "onsite" | null;
```

- [ ] **Step 5: Typecheck + commit**

```bash
pnpm tsc --noEmit
git add supabase/migrations/100_city_tax.sql src/lib/supabase/database.types.ts
git commit -m "feat(db): city tax snapshot on bookings + submit_booking v18 (migration 100)"
```

---

### Task 2: `src/lib/pricing/city-tax.ts` — pure math module (TDD)

**Files:**
- Create: `src/lib/pricing/city-tax.ts`
- Test: `src/lib/pricing/__tests__/city-tax.test.ts` (check where existing pricing tests live — `src/lib/pricing/__tests__/` or `src/lib/__tests__/`; follow the existing location for booking-total tests)

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, it, expect } from "vitest";
import { readCityTaxConfig, calcCityTax, type CityTaxConfig } from "../city-tax";

const CFG: CityTaxConfig = { enabled: true, adult_rate: 4.3, child_rate: 0, collect: "online" };

describe("readCityTaxConfig", () => {
  it("parses a valid settings blob", () => {
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: "4.30", child_rate: 0, collect: "onsite" } }))
      .toEqual({ enabled: true, adult_rate: 4.3, child_rate: 0, collect: "onsite" });
  });
  it("returns null when missing, disabled, or malformed", () => {
    expect(readCityTaxConfig({})).toBeNull();
    expect(readCityTaxConfig({ city_tax: { enabled: false, adult_rate: 4.3, child_rate: 0, collect: "online" } })).toBeNull();
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: "abc", child_rate: 0, collect: "online" } })).toBeNull();
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: 4.3, child_rate: 0, collect: "weird" } })).toBeNull();
    expect(readCityTaxConfig(null)).toBeNull();
  });
  it("rejects negative rates", () => {
    expect(readCityTaxConfig({ city_tax: { enabled: true, adult_rate: -1, child_rate: 0, collect: "online" } })).toBeNull();
  });
});

describe("calcCityTax", () => {
  it("adult_rate × adults × nights", () => {
    expect(calcCityTax(CFG, { adults: 2, children: 0 }, 3)).toBe(25.8);
  });
  it("children at child_rate (default exempt)", () => {
    expect(calcCityTax(CFG, { adults: 2, children: 2 }, 3)).toBe(25.8);
    expect(calcCityTax({ ...CFG, child_rate: 2 }, { adults: 2, children: 2 }, 3)).toBe(37.8);
  });
  it("rounds to 2 decimals", () => {
    expect(calcCityTax({ ...CFG, adult_rate: 1.111 }, { adults: 3, children: 0 }, 3)).toBe(10);
  });
  it("zero for zero nights or zero party", () => {
    expect(calcCityTax(CFG, { adults: 0, children: 0 }, 3)).toBe(0);
    expect(calcCityTax(CFG, { adults: 2, children: 0 }, 0)).toBe(0);
  });
});
```

- [ ] **Step 2: Run to verify it fails** (`pnpm vitest run <test path>` — module not found).

- [ ] **Step 3: Implementation**

```typescript
// src/lib/pricing/city-tax.ts
// Tourist tax (Kurtaxe / tassa di soggiorno) — pure math, single source of
// truth for widget display, server booking creation, and the monthly report.
// Config lives in properties.settings.city_tax (jsonb):
//   { enabled: boolean, adult_rate: number, child_rate: number, collect: "online" | "onsite" }
// We tax the booking's adults/children counts (ages are not collected);
// child_rate=0 (the default) means children are exempt.

export type CityTaxCollect = "online" | "onsite";

export interface CityTaxConfig {
  enabled: true;
  adult_rate: number;
  child_rate: number;
  collect: CityTaxCollect;
}

/** Parse + validate the settings blob. Returns null unless a fully valid, enabled config exists. */
export function readCityTaxConfig(settings: unknown): CityTaxConfig | null {
  if (!settings || typeof settings !== "object") return null;
  const raw = (settings as Record<string, unknown>).city_tax;
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.enabled !== true) return null;
  const adult = Number(o.adult_rate);
  const child = Number(o.child_rate ?? 0);
  if (!Number.isFinite(adult) || adult < 0 || !Number.isFinite(child) || child < 0) return null;
  if (o.collect !== "online" && o.collect !== "onsite") return null;
  return { enabled: true, adult_rate: adult, child_rate: child, collect: o.collect };
}

export function calcCityTax(
  config: CityTaxConfig,
  party: { adults: number; children: number },
  nights: number,
): number {
  if (nights <= 0) return 0;
  const amount = (config.adult_rate * Math.max(0, party.adults) + config.child_rate * Math.max(0, party.children)) * nights;
  return Math.round(amount * 100) / 100;
}
```

- [ ] **Step 4: Run tests** — expect PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/pricing/city-tax.ts src/lib/pricing/__tests__/city-tax.test.ts
git commit -m "feat(pricing): city-tax pure module (config parse + per-person-night math)"
```

---

### Task 3: Settings UI — "Tassa di soggiorno" card in the Tax section

**Files:**
- Modify: `src/app/manager/settings/property/page.tsx` (Tax section — the card with vatRate/vatNumber, ~line 1513)
- Modify: `src/lib/validations.ts` (`propertySettingsSchema` gains `city_tax`)
- Modify: `src/lib/i18n/translations.ts` (~8 keys × 4 locales)

- [ ] **Step 1: Schema** — in `propertySettingsSchema` (src/lib/validations.ts:133-159 area) add:

```typescript
city_tax: z.object({
  enabled: z.boolean(),
  adult_rate: z.coerce.number().min(0).max(100),
  child_rate: z.coerce.number().min(0).max(100),
  collect: z.enum(["online", "onsite"]),
}).optional(),
```

- [ ] **Step 2: Settings card** — inside the existing Tax section `<details>` card (after the VAT grid), add a Kurtaxe block following the page's patterns (state vars + load + save payload + BOTH dirty snapshots, exactly like `vatRate` is handled):
- State: `cityTaxEnabled: boolean`, `cityTaxAdultRate: string`, `cityTaxChildRate: string`, `cityTaxCollect: "online" | "onsite"`.
- Load from `data.settings.city_tax` (each field, with defaults `false`, `""`, `"0"`, `"online"`).
- UI: DS `Switch` (or the toggle pattern used elsewhere in the page) labeled `t("cityTax.enable")`; when enabled, a 2-col grid with two number `Input`s (`cityTax.adultRate` / `cityTax.childRate`, step 0.10, min 0) + a 2-option `Select` for `cityTax.collect` (`online` → `t("cityTax.collectOnline")`, `onsite` → `t("cityTax.collectOnsite")`) + hint `t("cityTax.hint")`.
- Save payload: add to the `settings` object sent to PUT `/api/property`:

```typescript
city_tax: cityTaxEnabled
  ? { enabled: true, adult_rate: Number(cityTaxAdultRate) || 0, child_rate: Number(cityTaxChildRate) || 0, collect: cityTaxCollect }
  : { enabled: false, adult_rate: 0, child_rate: 0, collect: cityTaxCollect },
```
- Dirty tracking: all four fields into `savedSnapshot` + `currentSnapshot` + the useMemo deps.

- [ ] **Step 3: i18n keys** (en/it/de/fr):
- `cityTax.title`: "Tourist tax" / "Tassa di soggiorno" / "Kurtaxe" / "Taxe de séjour"
- `cityTax.desc`: "Added automatically to every booking" / "Aggiunta automaticamente a ogni prenotazione" / "Wird jeder Buchung automatisch hinzugefügt" / "Ajoutée automatiquement à chaque réservation"
- `cityTax.enable`: "Charge tourist tax" / "Applica la tassa di soggiorno" / "Kurtaxe erheben" / "Appliquer la taxe de séjour"
- `cityTax.adultRate`: "Adults (per person / night)" / "Adulti (a persona / notte)" / "Erwachsene (pro Person / Nacht)" / "Adultes (par personne / nuit)"
- `cityTax.childRate`: "Children (per child / night, 0 = exempt)" / "Bambini (a bambino / notte, 0 = esenti)" / "Kinder (pro Kind / Nacht, 0 = befreit)" / "Enfants (par enfant / nuit, 0 = exonérés)"
- `cityTax.collectOnline`: "Collect online with the booking" / "Incassa online con la prenotazione" / "Online mit der Buchung einziehen" / "Encaisser en ligne avec la réservation"
- `cityTax.collectOnsite`: "Guest pays on arrival" / "L'ospite paga all'arrivo" / "Gast zahlt bei Ankunft" / "Le client paie à l'arrivée"
- `cityTax.hint`: "Your commune sets the rate — check its website or your tourist board." / "La tariffa la decide il tuo comune — la trovi sul sito comunale o dall'ente turistico." / "Den Tarif legt deine Gemeinde fest — siehe Gemeinde-Website oder Tourismusbüro." / "Le tarif est fixé par votre commune — voir son site web ou l'office de tourisme."

- [ ] **Step 4: Verify + commit** — `pnpm tsc --noEmit && pnpm vitest run && pnpm dev` (toggle on, save, reload, persists; StickySaveBar appears on change).

```bash
git add src/app/manager/settings/property/page.tsx src/lib/validations.ts src/lib/i18n/translations.ts
git commit -m "feat(settings): tourist tax card (rates + online/onsite toggle) in Tax section"
```

---

### Task 4: Widget plumbing — public API + provider expose `cityTax`

**Files:**
- Modify: `src/app/api/property/public/route.ts`
- Modify: `src/components/booking-widget/WidgetDataProvider.tsx`

- [ ] **Step 1: Public API** — the route already selects `settings`; add to the response object (next to `currency`):

```typescript
city_tax: readCityTaxConfig(data.settings),   // CityTaxConfig | null — import from "@/lib/pricing/city-tax"
```

- [ ] **Step 2: Provider** — add state + context (exact same pattern as `currency` from the CHF work):

```typescript
const [cityTax, setCityTax] = useState<CityTaxConfig | null>(null);
// in the propData handler:
setCityTax((propData?.city_tax as CityTaxConfig | null) ?? null);
```
Add `cityTax: CityTaxConfig | null` to the context type and value.

- [ ] **Step 3: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run src/components/booking-widget
git add src/app/api/property/public/route.ts src/components/booking-widget/WidgetDataProvider.tsx
git commit -m "feat(widget): expose city-tax config through public API + provider"
```

---

### Task 5: Widget ReviewStep — tax line (online) or amber notice (onsite)

**Files:**
- Modify: `src/components/booking-widget/steps/ReviewStep.tsx`
- Modify: `src/lib/i18n/translations.ts` (3 keys × 4 locales)

- [ ] **Step 1: Compute** — in ReviewStep, next to the existing `grandTotal` math (~line 128-141):

```typescript
const { cityTax } = useWidgetData(); // extend the existing destructure
const cityTaxAmount = cityTax ? calcCityTax(cityTax, { adults, children: childrenCount }, nights) : 0;
const grandTotal = roomTotal + extrasTotal + lateCheckinFee + (cityTax?.collect === "online" ? cityTaxAmount : 0);
```
(import `calcCityTax` from `@/lib/pricing/city-tax`; reuse the component's existing `adults`/`childrenCount`/`nights` variables — read the file for the actual names.)

- [ ] **Step 2: Render** — in the price-breakdown card, after the extras lines:
- `collect === "online"` and amount > 0 → a normal breakdown row:

```tsx
<div className="flex items-center justify-between text-sm">
  <span className="text-muted-foreground">{tt("widget.review.cityTax").replace("{detail}", cityTaxDetail)}</span>
  <span>{formatMoney(cityTaxAmount, currency)}</span>
</div>
```
where `cityTaxDetail` = `` `${formatMoney(cityTax.adult_rate, currency)} × ${adults} × ${nights}` `` (children appended only when `child_rate > 0 && childrenCount > 0`).
- `collect === "onsite"` and amount > 0 → amber notice below the total (same visual pattern as existing amber notices in the widget, e.g. ArrivalTimeStep's `border-amber-500/30 bg-amber-500/5` block):

```tsx
<div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700">
  {tt("widget.review.cityTaxOnsite").replace("{amount}", formatMoney(cityTaxAmount, currency))}
</div>
```

- [ ] **Step 3: i18n**
- `widget.review.cityTax`: en "Tourist tax ({detail})" / it "Tassa di soggiorno ({detail})" / de "Kurtaxe ({detail})" / fr "Taxe de séjour ({detail})"
- `widget.review.cityTaxOnsite`: en "Tourist tax not included: {amount} — to be paid at the property." / it "Tassa di soggiorno esclusa: {amount} — da pagare in struttura." / de "Kurtaxe nicht inbegriffen: {amount} — vor Ort zu bezahlen." / fr "Taxe de séjour non incluse : {amount} — à régler sur place."
- `widget.review.cityTaxFree`: not needed (omit row when 0). Only 2 keys.

- [ ] **Step 4: Verify + commit** — typecheck, widget tests, manual `pnpm dev` check with a property whose settings have city_tax enabled (set via Task 3 UI locally).

```bash
git add src/components/booking-widget/steps/ReviewStep.tsx src/lib/i18n/translations.ts
git commit -m "feat(widget): city-tax line (online) / pay-on-arrival notice (onsite) in review step"
```

---

### Task 6: Server booking creation — compute, include in total when online, snapshot

**Files:**
- Modify: `src/lib/actions/booking.ts` (submitBooking — total block ~lines 223-300 + the RPC call)
- Test: extend `src/lib/actions/__tests__/booking.test.ts` (follow its existing mock pattern)

- [ ] **Step 1: Compute server-side** — after `serverTotal` is computed (line ~254). The function already fetches the property (the CHF work threads `property.currency` — the same fetch has `settings` or can add it; read the file and extend the existing property select with `settings` if needed):

```typescript
import { readCityTaxConfig, calcCityTax } from "@/lib/pricing/city-tax";

const cityTaxConfig = readCityTaxConfig(property?.settings);
const cityTaxAmount = cityTaxConfig
  ? calcCityTax(cityTaxConfig, { adults, children }, nights)
  : null;
const chargedTotal = serverTotal + (cityTaxConfig?.collect === "online" && cityTaxAmount ? cityTaxAmount : 0);
```
Use `chargedTotal` everywhere `serverTotal` was passed onward (RPC `p_total`, the split — check `calculateSplit(paymentPolicy, total, ...)` call site, confirmation email `total`). The fee-mismatch error check (~line 161) compares late-checkin fees only — unaffected.

- [ ] **Step 2: RPC params** — the `.rpc("submit_booking", {...})` call gains:

```typescript
p_city_tax_amount: cityTaxAmount,
p_city_tax_collect: cityTaxAmount != null ? cityTaxConfig!.collect : null,
```

- [ ] **Step 3: Test** — in the existing booking test file, add a case: property settings with `city_tax {enabled, adult_rate: 4.3, child_rate: 0, collect: "online"}`, 2 adults, 3 nights → the RPC mock receives `p_total` = base total + 25.80 and `p_city_tax_amount: 25.8`; and an `onsite` case → `p_total` unchanged, `p_city_tax_amount: 25.8`, `p_city_tax_collect: "onsite"`. Follow the file's existing supabase mock plumbing exactly.

- [ ] **Step 4: Run + commit**

```bash
pnpm vitest run src/lib/actions && pnpm tsc --noEmit
git add src/lib/actions/booking.ts src/lib/actions/__tests__/booking.test.ts
git commit -m "feat(booking): compute + snapshot city tax server-side; online tax included in total"
```

---

### Task 7: Stripe checkout — city-tax line item when online

**Files:**
- Modify: `src/app/api/stripe/checkout/route.ts` (line-items block, after the extras loop ~line 225)

- [ ] **Step 1: Add the line item from the BOOKING SNAPSHOT** (not recomputed — the snapshot is the contract):

The route already fetches the booking row; add `city_tax_amount, city_tax_collect` to that select. After the extras line items:

```typescript
// City tax — only when collected online; the snapshot was computed at
// booking creation (src/lib/actions/booking.ts) and is already inside
// bookings.total, so checkout line items must include it to match.
if (booking.city_tax_collect === "online" && Number(booking.city_tax_amount) > 0) {
  lineItems.push({
    price_data: {
      currency: propertyCurrency,
      product_data: { name: "Tourist tax / Tassa di soggiorno" },
      unit_amount: Math.round(Number(booking.city_tax_amount) * 100),
    },
    quantity: 1,
  });
}
```
The existing `totalCents` reduction + `calculateSplit` then operate on the tax-inclusive total automatically — verify the deposit replacement block (~line 245) uses `split.deposit_amount` derived from this total (it does; no change).

- [ ] **Step 2: Typecheck + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run src/lib/__tests__/stripe.test.ts
git add src/app/api/stripe/checkout/route.ts
git commit -m "feat(checkout): city-tax line item from booking snapshot (online collection)"
```

---

### Task 8: Manager booking detail + emails

**Files:**
- Modify: `src/app/manager/bookings/[id]/page.tsx` (pricing card)
- Modify: `src/lib/email/booking-confirmation.ts`
- Modify: `src/lib/i18n/translations.ts` (2 keys × 4 locales)

- [ ] **Step 1: Booking detail** — the detail API select gains `city_tax_amount, city_tax_collect` (check `src/app/api/bookings-list/[id]/route.ts` select). In the pricing breakdown card, after the extras rows:
- online: row `t("bookingDetail.cityTax")` → `formatMoney(Number(booking.city_tax_amount), bookingCurrency)`
- onsite: muted row `t("bookingDetail.cityTaxOnsite", ...)` with the amount, visually outside the charged total (e.g. below the total line, `text-muted-foreground`).

i18n:
- `bookingDetail.cityTax`: "Tourist tax" / "Tassa di soggiorno" / "Kurtaxe" / "Taxe de séjour"
- `bookingDetail.cityTaxOnsite`: "Tourist tax {amount} — collected at the property" / "Tassa di soggiorno {amount} — incassata in struttura" / "Kurtaxe {amount} — wird vor Ort bezahlt" / "Taxe de séjour {amount} — encaissée sur place"

- [ ] **Step 2: Confirmation email** — `BookingEmailData` gains `cityTaxAmount?: number | null; cityTaxCollect?: "online" | "onsite" | null;`. In the line-items table: online → a row "Tourist tax — {formatMoney(...)}" before the Total row; onsite → a note line under the total: "Tourist tax {amount} to be paid at the property." (plain English + the data is localized by the existing email locale mechanism — read how the template localizes other labels and follow it; if the template is EN-only, keep EN). Caller (`submitBooking` → `sendBookingConfirmation`) passes both fields.

- [ ] **Step 3: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run
git add src/app/manager/bookings/[id]/page.tsx src/app/api/bookings-list/[id]/route.ts src/lib/email/booking-confirmation.ts src/lib/actions/booking.ts src/lib/i18n/translations.ts
git commit -m "feat(city-tax): booking detail rows + confirmation email line/note"
```

---

### Task 9: Monthly report — API + CSV + download UI

**Files:**
- Create: `src/app/api/manager/city-tax-report/route.ts`
- Modify: `src/app/manager/settings/property/page.tsx` (small download block inside the Task-3 card)
- Modify: `src/lib/i18n/translations.ts` (3 keys × 4 locales)

- [ ] **Step 1: API** — `GET /api/manager/city-tax-report?month=YYYY-MM&format=csv|json`. Auth via the same guard pattern as other manager APIs (`requireAuth` + `getScopedPropertyIds`). Logic:

```typescript
// Bookings whose stay intersects the month, scoped to the user's properties,
// status not cancelled/archived. Person-nights are counted on the nights that
// fall INSIDE the month (a 30 Jun → 2 Jul stay contributes 1 night to June).
// Manual bookings (city_tax_amount IS NULL) are EXCLUDED and counted separately
// so the host knows the report is partial.
```
Select `check_in, check_out, adults, children, city_tax_amount, city_tax_collect, rooms!inner(property_id)` with `.in("rooms.property_id", targetIds)`, `.neq("status", "cancelled")`, `.is("archived_at", null)`, stay-overlap filters (`check_in < monthEnd`, `check_out > monthStart`). Compute per booking: `nightsInMonth` (clamp stay to month bounds), `personNights = (adults + children) × nightsInMonth`, and prorated tax `city_tax_amount × nightsInMonth / totalNights`. Response JSON: `{ month, person_nights, tax_total, currencyTotals: {...by property currency...}, bookings_count, excluded_manual_count }`. `format=csv` returns rows: `booking_ref, check_in, check_out, adults, children, nights_in_month, person_nights, tax_amount, collect` with `Content-Disposition: attachment; filename="city-tax-YYYY-MM.csv"`.
Group totals per property currency (fetch the properties' `currency` like the stats route does) — never sum EUR+CHF.

- [ ] **Step 2: Settings UI** — inside the Kurtaxe card (Task 3), when enabled: a row with a month `<input type="month">` (default previous month) + outline DS Button `t("cityTax.downloadReport")` linking to the CSV URL. Hint `t("cityTax.reportHint")` = "Person-nights and tax collected, for your communal declaration." (4 locales: it "Notti-persona e tassa incassata, per la dichiarazione al comune." / de "Personennächte und eingezogene Kurtaxe für die Meldung an die Gemeinde." / fr "Nuitées-personnes et taxe perçue, pour la déclaration à la commune.") Third key `cityTax.downloadReport`: "Download monthly report (CSV)" / "Scarica riepilogo mensile (CSV)" / "Monatsbericht herunterladen (CSV)" / "Télécharger le rapport mensuel (CSV)".

- [ ] **Step 3: Test** — route test following an existing manager-API route test pattern (e.g. the cross-property extras guard test added in PR #311): mock two bookings straddling the month boundary, assert person-nights clamping and the manual-booking exclusion count.

- [ ] **Step 4: Verify + commit**

```bash
pnpm vitest run && pnpm tsc --noEmit
git add src/app/api/manager/city-tax-report src/app/manager/settings/property/page.tsx src/lib/i18n/translations.ts
git commit -m "feat(city-tax): monthly person-nights report (JSON+CSV) + download in settings"
```

---

### Task 10: Verify, architecture map, ship

**Files:**
- Modify: `docs/architecture.html`

- [ ] **Step 1: Full verification**

```bash
pnpm vitest run && pnpm tsc --noEmit && pnpm lint 2>&1 | tail -3
```
All green (note: an unrelated untracked test file from a concurrent session may exist — judge failures by file ownership).

- [ ] **Step 2: E2E local** — `pnpm dev`: enable city tax on a property (4.30/0, online) → widget booking → review shows the tax row and tax-inclusive total → switch to onsite → amber notice and lower total. Settings → report button downloads a CSV.

- [ ] **Step 3: architecture.html** — bookings node gains `city_tax_amount/city_tax_collect`; add `/api/manager/city-tax-report` to the API nodes; mention the `city-tax.ts` module next to `currency.ts`. Validate the embedded JSON parses (same method as the CHF update).

- [ ] **Step 4: Merge + push to main (staging)** following the worktree finishing flow; staging smoke test: settings card → widget CHF property shows `Kurtaxe (CHF 4.30 × 2 × 3)` row → Stripe test checkout includes the "Tourist tax" line item.

```bash
git add docs/architecture.html
git commit -m "docs(architecture): city-tax module + report endpoint + booking snapshot columns"
```

---

## Self-review notes

- **Spec coverage:** UX decision 1 (host toggle online/onsite → Task 3 + 5), 2 (generic engine, not CH-gated → settings card shows for all properties), 3 (snapshot at creation → Tasks 1+6), 7 (monthly report → Task 9), 8 (CompliancePanel Kurtaxe status — *deferred*: the booking-detail row covers the per-booking view; the CompliancePanel line ships with sub-project 4 Meldeschein where that panel gets its CH variant), 9 (release gate untouched — no compliance coupling).
- **Type consistency:** `CityTaxConfig`/`readCityTaxConfig`/`calcCityTax` defined once (Task 2), used in Tasks 4-6, 9. `city_tax_amount`/`city_tax_collect` named identically in SQL, TS types, RPC params, API selects.
- **Judgment calls:** tax inside `bookings.total` when online (it's charged money; deposit split applies to the tax-inclusive total); manual bookings excluded from report v1 with explicit count; child ages not collected → flat `children × child_rate`.
