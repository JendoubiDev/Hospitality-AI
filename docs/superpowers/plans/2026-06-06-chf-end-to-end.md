# CHF End-to-End Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A property in Switzerland prices, displays, charges, refunds and reports everything in CHF — and a property in Italy keeps doing everything in EUR — driven by two new first-class columns: `properties.country` and `properties.currency`.

**Architecture:** Add `country` + `currency` columns to `properties` (migration 099). A new pure helper `src/lib/currency.ts` (`formatMoney`, `currencySymbol`) replaces every hardcoded `€`/`&euro;` in the booking money chain. Currency flows: DB column → payment APIs (checkout/charge-balance/cron) → widget via `/api/property/public` → manager UI via the scope provider's property list → emails via a new `currency` field on their data interfaces. Stats are refactored to group by currency (`segments[]`) so EUR+CHF never sum together.

**Tech Stack:** Next.js App Router, Supabase (Postgres), Stripe, Vitest, `Intl.NumberFormat`.

**Spec:** `docs/superpowers/specs/2026-06-06-swiss-market-design.md` (sub-project 1).

**Out of scope (later sub-projects):** TWINT (`payment_method_types`), Kurtaxe engine, Meldeschein export, country-gating of the Alloggiati settings section, `bookings.currency` snapshot column (YAGNI — currency changes on a live property are blocked in the UI instead), marketing/geo-pricing pages (`src/lib/geo-pricing.ts` stays for Bedly subscription pricing), FeatureGate plan prices, legal pages.

**Conventions used below:**
- All paths relative to repo root.
- Run commands from repo root.
- Commit after every task (per project memory: commit + push to `main` = staging).

---

### Task 1: Migration 099 — `properties.country` + `properties.currency`

**Files:**
- Create: `supabase/migrations/099_property_country_currency.sql`

- [ ] **Step 1: Write the migration**

```sql
-- 099_property_country_currency.sql
-- Swiss market support (spec 2026-06-06): first-class country + currency on properties.
-- currency drives the whole money chain (checkout, widget, manager UI, emails, stats).
-- country will later gate compliance modules (Alloggiati vs Meldewesen) — sub-project 4.

alter table properties
  add column if not exists country text,
  add column if not exists currency text not null default 'EUR'
    check (currency in ('EUR', 'CHF'));

comment on column properties.country is
  'ISO-2 country code (IT, CH, DE, FR, ...). Drives compliance-module gating and currency default. NULL = not yet confirmed by host.';
comment on column properties.currency is
  'Booking currency for this property. EUR or CHF. Changing it does NOT convert existing prices.';

-- Backfill: the legacy signal is settings->>'currency' (written ad-hoc, read by checkout).
update properties
  set currency = 'CHF', country = coalesce(country, 'CH')
  where lower(coalesce(settings->>'currency', '')) = 'chf';
```

- [ ] **Step 2: Apply to staging**

Run (staging project ref `agtahelcbqaqhwaqqius`):
```bash
supabase db push --linked 2>/dev/null || echo "use Supabase MCP apply_migration with name=property_country_currency against the staging project"
```
If the CLI isn't linked, apply via the Supabase MCP `apply_migration` tool (project `agtahelcbqaqhwaqqius`, name `property_country_currency`, query = file contents). Production gets it at the next promote (migration-parity check per project memory).

Expected: `properties` has `country` (nullable) and `currency` (default `'EUR'`).

- [ ] **Step 3: Verify**

Run via Supabase MCP `execute_sql` on staging:
```sql
select column_name, data_type, column_default from information_schema.columns
where table_name = 'properties' and column_name in ('country', 'currency');
```
Expected: 2 rows.

- [ ] **Step 4: Update TypeScript Property type**

Modify `src/lib/supabase/types.ts` — in the `Property` type (around line 21-45, next to `address: string | null`), add:

```typescript
  country: string | null;
  currency: "EUR" | "CHF";
```

- [ ] **Step 5: Typecheck + commit**

```bash
pnpm tsc --noEmit
git add supabase/migrations/099_property_country_currency.sql src/lib/supabase/types.ts
git commit -m "feat(db): properties.country + properties.currency (migration 099)"
```

---

### Task 2: `src/lib/currency.ts` — shared money formatting (TDD)

**Files:**
- Create: `src/lib/currency.ts`
- Test: `src/lib/__tests__/currency.test.ts`

Design notes: EUR keeps today's compact symbol-first rendering (`€435`, `€435.50`) to avoid a visual regression across the whole app. CHF uses the Swiss convention `CHF 1'250.00` (de-CH grouping, always 2 decimals — Swiss prices are conventionally shown with rappen). `decimals: 2` option forces 2 decimals for receipts/totals in either currency.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/__tests__/currency.test.ts
import { describe, it, expect } from "vitest";
import { formatMoney, currencySymbol, normalizeCurrency } from "../currency";

describe("normalizeCurrency", () => {
  it("maps chf/CHF to CHF", () => {
    expect(normalizeCurrency("chf")).toBe("CHF");
    expect(normalizeCurrency("CHF")).toBe("CHF");
  });
  it("defaults everything else to EUR", () => {
    expect(normalizeCurrency("eur")).toBe("EUR");
    expect(normalizeCurrency(null)).toBe("EUR");
    expect(normalizeCurrency(undefined)).toBe("EUR");
    expect(normalizeCurrency("usd")).toBe("EUR");
  });
});

describe("currencySymbol", () => {
  it("returns € for EUR and CHF for CHF", () => {
    expect(currencySymbol("EUR")).toBe("€");
    expect(currencySymbol("CHF")).toBe("CHF ");
  });
});

describe("formatMoney", () => {
  it("formats EUR compact symbol-first (no forced decimals)", () => {
    expect(formatMoney(435, "EUR")).toBe("€435");
    expect(formatMoney(435.5, "EUR")).toBe("€435.50");
  });
  it("formats CHF Swiss-style with apostrophe grouping and 2 decimals", () => {
    expect(formatMoney(1250, "CHF")).toBe("CHF 1’250.00");
    expect(formatMoney(4.3, "CHF")).toBe("CHF 4.30");
  });
  it("forces 2 decimals for EUR when decimals: 2", () => {
    expect(formatMoney(435, "EUR", { decimals: 2 })).toBe("€435.00");
  });
  it("groups EUR thousands", () => {
    expect(formatMoney(1250, "EUR")).toBe("€1,250");
  });
});
```

Note: de-CH `Intl` grouping uses U+2019 (’), not ASCII apostrophe — the test string above uses ’.

- [ ] **Step 2: Run the test to verify it fails**

```bash
pnpm vitest run src/lib/__tests__/currency.test.ts
```
Expected: FAIL — `Cannot find module '../currency'`.

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/currency.ts
// Per-property booking-money formatting (EUR for IT/EU properties, CHF for Swiss).
// NOT for Bedly subscription pricing — that stays in src/lib/geo-pricing.ts.
//
// EUR intentionally keeps the app's historical compact rendering ("€435") so the
// existing IT/EU surface doesn't visually change; CHF follows the Swiss
// convention "CHF 1'250.00" (de-CH grouping, always 2 decimals).

export type BookingCurrency = "EUR" | "CHF";

/** Coerce any stored value ("chf", "CHF", null, settings leftovers) to a BookingCurrency. */
export function normalizeCurrency(input: unknown): BookingCurrency {
  return typeof input === "string" && input.toUpperCase() === "CHF" ? "CHF" : "EUR";
}

/** Symbol/prefix for inline use (e.g. CountUp prefix). CHF includes a trailing space. */
export function currencySymbol(currency: BookingCurrency): string {
  return currency === "CHF" ? "CHF " : "€";
}

export function formatMoney(
  amount: number,
  currency: BookingCurrency = "EUR",
  opts?: { decimals?: 0 | 2 },
): string {
  if (currency === "CHF") {
    const n = new Intl.NumberFormat("de-CH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return `CHF ${n}`;
  }
  const forced = opts?.decimals;
  const n = new Intl.NumberFormat("en", {
    minimumFractionDigits: forced ?? (Number.isInteger(amount) ? 0 : 2),
    maximumFractionDigits: 2,
  }).format(amount);
  return `€${n}`;
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
pnpm vitest run src/lib/__tests__/currency.test.ts
```
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/currency.ts src/lib/__tests__/currency.test.ts
git commit -m "feat(currency): formatMoney/currencySymbol/normalizeCurrency helpers"
```

---

### Task 3: Payment APIs read the `currency` column

**Files:**
- Modify: `src/app/api/stripe/checkout/route.ts:77-119`
- Modify: `src/app/api/bookings/charge-balance/route.ts:76-127`
- Modify: `src/app/api/cron/charge-balances/route.ts:92-135`

All three currently read `settings->>'currency'`. Switch to the column with settings fallback (properties created before a backfill re-run).

- [ ] **Step 1: checkout/route.ts**

In the property select (around line 85), add `currency` to the selected columns:

```typescript
.select(`settings, currency, connect_account:stripe_connect_accounts(...)`)  // add `currency`
```

Replace the currency-resolution block (around lines 99-104):

```typescript
// BEFORE
// settings.currency is set by the geo-pricing middleware ("eur" | "chf")
if (typeof propSettings.currency === "string" && propSettings.currency) {
  propertyCurrency = propSettings.currency.toLowerCase();
}

// AFTER
// properties.currency (migration 099) is the source of truth; legacy
// settings.currency kept as fallback for rows predating the backfill.
import { normalizeCurrency } from "@/lib/currency"; // (top of file)
propertyCurrency = normalizeCurrency(
  (prop as { currency?: string } | null)?.currency ?? propSettings.currency,
).toLowerCase();
```

Line 119 (`const currencySymbol = propertyCurrency === "chf" ? "CHF" : "€";`) stays as-is — it already branches correctly.

- [ ] **Step 2: charge-balance/route.ts and cron/charge-balances/route.ts**

Same pattern in both: add `currency` to the properties select, then:

```typescript
const chargeCurrency = normalizeCurrency(prop?.currency ?? propSettings.currency).toLowerCase();
```

(keep the existing variable name `chargeCurrency` used at the PaymentIntent call sites — line 127 and line 135 respectively.)

- [ ] **Step 3: Typecheck + existing tests**

```bash
pnpm tsc --noEmit && pnpm vitest run src/lib/__tests__/stripe.test.ts
```
Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/stripe/checkout/route.ts src/app/api/bookings/charge-balance/route.ts src/app/api/cron/charge-balances/route.ts
git commit -m "feat(payments): read properties.currency column (settings fallback) in checkout + balance charges"
```

---### Task 4: Widget — currency from `/api/property/public` to every step

**Files:**
- Modify: `src/app/api/property/public/route.ts` (select + response)
- Modify: `src/components/booking-widget/WidgetDataProvider.tsx` (state + context)
- Modify: `src/components/booking-widget/components/Calendar.tsx:150`
- Modify: `src/components/booking-widget/steps/RoomStep.tsx:94` (caption)
- Modify: `src/components/booking-widget/steps/ArrivalTimeStep.tsx:78,104`
- Modify: `src/components/booking-widget/steps/ReviewStep.tsx:671,729-730`

- [ ] **Step 1: public API returns `currency`**

In `src/app/api/property/public/route.ts`: add `currency` to the `.select(...)` string (line ~36) and to the response object (near `property_type`, line ~124):

```typescript
currency: normalizeCurrency((data as { currency?: string }).currency),
```
(import `normalizeCurrency` from `@/lib/currency`; add `currency: string` to the row type at line ~26.)

- [ ] **Step 2: WidgetDataProvider exposes `currency`**

Next to `propertyType` state (line ~171):

```typescript
const [currency, setCurrency] = useState<BookingCurrency>("EUR");
```
In the `propData` handler: `setCurrency(normalizeCurrency(propData?.currency));`
Add `currency` to the provider's context value and its TypeScript context type (same pattern as `propertyType`). Import `BookingCurrency, normalizeCurrency` from `@/lib/currency`.

- [ ] **Step 3: Replace hardcoded € in the four widget components**

Each component gets `const { currency } = useWidgetData();` (the existing context hook in `WidgetDataProvider.tsx` — check its exact exported name and reuse it) and `import { formatMoney } from "@/lib/currency";`.

- `Calendar.tsx:150`: `€{price}` → `{formatMoney(price, currency)}`
- `ArrivalTimeStep.tsx:78` and `:104`: `+€{fee}` → `+{formatMoney(fee, currency)}`
- `ReviewStep.tsx:671`: `Pay €{grandTotal}` → `Pay {formatMoney(grandTotal, currency, { decimals: 2 })}` (keep the existing i18n key structure — the amount is interpolated, only the formatting expression changes)
- `ReviewStep.tsx:729-730`: same change for the deposit button.
- `RoomStep.tsx:94`: update the "from €X" caption expression the comment refers to — find the actual JSX below the comment and use `formatMoney`.

If Calendar/steps are rendered outside the provider (check imports), thread `currency` as a prop from the parent step instead — do NOT create a second context.

- [ ] **Step 4: Run widget tests + typecheck**

```bash
pnpm tsc --noEmit && pnpm vitest run src/components/booking-widget
```
Expected: PASS. If a widget test snapshot asserts `€`, update the assertion to the new `formatMoney` output (EUR output is unchanged by design — failures here mean a regression).

- [ ] **Step 5: Manual smoke (local)**

```bash
pnpm dev
```
Open the widget for the demo property (EUR): prices render exactly as before. Then in Supabase staging set one test property `currency='CHF'` and confirm the widget shows `CHF 145.00`-style prices end-to-end through Review.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/property/public/route.ts src/components/booking-widget
git commit -m "feat(widget): per-property currency (CHF-aware prices through all steps)"
```

---

### Task 5: Setup wizard + `/api/setup` persist country + currency

**Files:**
- Modify: `src/app/api/setup/route.ts` (property insert + confirmation email lines ~223-229)
- Modify: `src/app/setup/page.tsx:667,693` (recap prices)

- [ ] **Step 1: Persist on creation**

In `src/app/api/setup/route.ts`, where the property row is inserted, derive and store:

```typescript
import { deriveAccountCountry } from "@/lib/stripe/connect";

const country = deriveAccountCountry(parsed.address); // existing helper, CH fallback only for Stripe — here:
// deriveAccountCountry falls back to "CH"; for the property row we only trust an explicit match:
const explicitCountry = /\b(ch|schweiz|suisse|svizzera|switzerland)\b/i.test(parsed.address) ? "CH" : country !== "CH" ? country : null;
const currency = explicitCountry === "CH" ? "CHF" : "EUR";
// add to the insert payload:
//   country: explicitCountry, currency,
```

Rationale: `deriveAccountCountry`'s CH-fallback is right for Stripe but wrong as a stored fact — an unmatched address must store `country: null` (host confirms in settings, Task 6), while currency safely defaults to EUR.

- [ ] **Step 2: Setup recap + email currency**

`src/app/setup/page.tsx:667,693`: replace `€{room.price}` / `€{extra.price}` with `{formatMoney(room.price, currency)}` where `currency` is the value computed from the address field in the wizard state (same regex as Step 1, client-side: `const currency = /\b(ch|schweiz|suisse|svizzera|switzerland)\b/i.test(address) ? "CHF" : "EUR"`).
`src/app/api/setup/route.ts:223,229` (setup confirmation email): same — use `formatMoney(r.price, currency)`.

- [ ] **Step 3: Typecheck + commit**

```bash
pnpm tsc --noEmit
git add src/app/api/setup/route.ts src/app/setup/page.tsx
git commit -m "feat(setup): derive + persist property country/currency from address"
```

---

### Task 6: Settings UI — country + currency in the General section

**Files:**
- Modify: `src/app/manager/settings/property/page.tsx` (General section, state, save payload, snapshot)
- Modify: `src/app/api/property/route.ts:78-127` (top-level column handling)
- Modify: `src/lib/validations.ts` (property PUT schema — top-level, NOT propertySettingsSchema)
- Modify: `src/lib/i18n/translations.ts` (4 locales × 4 keys)

- [ ] **Step 1: API accepts the two columns**

In `src/app/api/property/route.ts`, in the top-level column block (lines 78-127, next to `checkin_type`):

```typescript
if (typeof body.country === "string" || body.country === null) {
  updates.country = body.country ? String(body.country).toUpperCase().slice(0, 2) : null;
}
if (body.currency === "EUR" || body.currency === "CHF") {
  updates.currency = body.currency;
}
```
Add `country: z.string().length(2).nullable().optional(), currency: z.enum(["EUR", "CHF"]).optional()` to the PUT validation schema in `src/lib/validations.ts` (find the schema this route parses — follow the existing fields like `checkin_type`).

- [ ] **Step 2: Settings page fields**

In `src/app/manager/settings/property/page.tsx`:
- State: `const [country, setCountry] = useState<string>(""); const [currency, setCurrency] = useState<"EUR" | "CHF">("EUR");`
- Load (in the fetch handler ~line 212-298): `setCountry(data.country || ""); setCurrency(data.currency === "CHF" ? "CHF" : "EUR");`
- In the **General** section, after the address field, add two DS Select fields side by side (`grid grid-cols-1 sm:grid-cols-2 gap-4`):
  - Country: DS `Select` with the countries already supported by `COUNTRY_TOKENS` (IT, CH, DE, FR, AT, ES — start with these six; value uppercase ISO-2), label `t("property.country")`.
  - Currency: DS `Select` with EUR/CHF, label `t("property.currency")`, hint `t("property.currencyHint")` = "La valuta delle prenotazioni. Cambiarla non converte i prezzi esistenti." When country changes to CH, auto-set currency to CHF (and to EUR for other countries) but leave it editable.
- Save payload (`handleSave`, ~line 407-422): add `country: country || null, currency`.
- Dirty tracking: add both fields to the `savedSnapshot` JSON (line ~266) so `useDirtyForm`/StickySaveBar picks them up — follow exactly how `address` is included.

- [ ] **Step 3: i18n keys**

Add to `src/lib/i18n/translations.ts` for en/it/de/fr: `property.country` (Country/Paese/Land/Pays), `property.currency` (Currency/Valuta/Währung/Devise), `property.currencyHint` (EN: "Booking currency. Changing it does not convert existing prices."; IT as above; DE: "Buchungswährung. Eine Änderung rechnet bestehende Preise nicht um."; FR: "Devise des réservations. La modifier ne convertit pas les prix existants.").

- [ ] **Step 4: Local test + commit**

```bash
pnpm dev
```
Settings → Property → General: set country CH → currency flips to CHF; save; reload page; both persist. Then:

```bash
pnpm tsc --noEmit
git add src/app/manager/settings/property/page.tsx src/app/api/property/route.ts src/lib/validations.ts src/lib/i18n/translations.ts
git commit -m "feat(settings): country + currency fields on property General section"
```

---

### Task 7: Scope provider exposes per-property currency to manager pages

**Files:**
- Modify: the endpoint backing the scope provider's property list — `src/app/api/properties/route.ts` (add `currency` to the select/response)
- Modify: `src/lib/scope/context.tsx` (property record type + a `currencyFor(propertyId)` helper)
- Test: `src/lib/scope/__tests__/context.test.tsx` (extend existing tests)

- [ ] **Step 1: Extend the API + context**

`/api/properties` already returns the owned-property list for the switcher (un-gated since Session 10). Add `currency` to its select and response rows.

In `src/lib/scope/context.tsx`, extend the property record type with `currency: "EUR" | "CHF"` and expose from `useScope()`:

```typescript
/** Booking currency for a property in scope; EUR fallback for unknown ids. */
const currencyFor = useCallback(
  (propertyId: string | null | undefined): BookingCurrency =>
    normalizeCurrency(properties.find((p) => p.id === propertyId)?.currency),
  [properties],
);
```
Add `currencyFor` to the context value and its type.

- [ ] **Step 2: Test**

In `src/lib/scope/__tests__/context.test.tsx` (or create alongside the existing context test — follow its mock pattern, including the eslint-disable notes documented for that file): mock the properties fetch with one EUR and one CHF property, assert `currencyFor(chfId) === "CHF"`, `currencyFor("missing") === "EUR"`.

```bash
pnpm vitest run src/lib/scope
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/properties/route.ts src/lib/scope/context.tsx src/lib/scope/__tests__
git commit -m "feat(scope): expose per-property currency via useScope().currencyFor"
```

---

### Task 8: Manager UI — bookings surfaces

**Files:**
- Modify: `src/app/manager/bookings/page.tsx:442,565`
- Modify: `src/app/manager/bookings/[id]/page.tsx:337,345,371`
- Modify: `src/app/manager/bookings/new/page.tsx:342,460,463,474`
- Modify: `src/components/manager/BookingPaymentCard.tsx:72`
- Modify: `src/components/manager/PaymentSchedule.tsx:114,128`
- Modify: `src/components/manager/BankTransferPending.tsx:83`

Pattern for every change: `import { formatMoney } from "@/lib/currency";` + currency from `useScope().currencyFor(propertyId)` where the row's property id is available (bookings rows include `rooms.property_id`; the detail page has the booking's property; components receive it as a new optional prop `currency?: BookingCurrency` defaulting to `"EUR"`, passed by their parent page).

- [ ] **Step 1: List + detail pages**

- `bookings/page.tsx:442`: `&euro;{Number(b.total)}` → `{formatMoney(Number(b.total), currencyFor(b.rooms?.property_id))}`
- `bookings/page.tsx:565` (calendar view): same substitution.
- `bookings/[id]/page.tsx:337,345,371`: compute once `const bookingCurrency = currencyFor(booking?.room?.property_id);` then `€{x}` → `{formatMoney(x, bookingCurrency)}` on the three lines.

- [ ] **Step 2: Child components take a `currency` prop**

`BookingPaymentCard`, `PaymentSchedule`, `BankTransferPending`: add prop `currency?: BookingCurrency` (default `"EUR"`), replace their hardcoded `€{...}` with `formatMoney(..., currency)`, and pass `currency={bookingCurrency}` from `bookings/[id]/page.tsx` where they are rendered.

- [ ] **Step 3: Manual booking form**

`bookings/new/page.tsx:342,460,463,474`: the form already knows the selected room → property. Compute `const formCurrency = currencyFor(selectedRoom?.property_id ?? scopedPropertyId);` and replace the four `€{...}` sites with `formatMoney`.

- [ ] **Step 4: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm dev
```
Check bookings list + a booking detail render unchanged for EUR. Then:

```bash
git add src/app/manager/bookings src/components/manager/BookingPaymentCard.tsx src/components/manager/PaymentSchedule.tsx src/components/manager/BankTransferPending.tsx
git commit -m "feat(manager): per-property currency on bookings list/detail/new + payment components"
```

---

### Task 9: Manager UI — rooms, calendar, pricing, search, notifications bell

**Files:**
- Modify: `src/app/manager/rooms/page.tsx:368`
- Modify: `src/app/manager/rooms/[id]/page.tsx:206`
- Modify: `src/app/manager/calendar/page.tsx:676`
- Modify: `src/components/manager/SeasonalPricing.tsx:222-286`
- Modify: `src/components/manager/GlobalSearch.tsx:196,285`
- Modify: `src/components/manager/NotificationBell.tsx:286-287`

- [ ] **Step 1: Rooms + calendar pages**

Same pattern as Task 8 (`useScope().currencyFor(room.property_id)`):
- `rooms/page.tsx:368` and `rooms/[id]/page.tsx:206`: `€{room.price}` → `formatMoney(room.price, currencyFor(room.property_id))`
- `calendar/page.tsx:676`: `€{extraCost}` → `formatMoney(extraCost, currencyFor(<the booking's property id available in that cell's data>))` — the calendar page already loads rooms with property ids; reuse them.

- [ ] **Step 2: SeasonalPricing**

`SeasonalPricing.tsx` renders for one room → one property. Add prop `currency?: BookingCurrency` (default `"EUR"`), replace every `€{...}` in lines 222-286 with `formatMoney(..., currency)`, pass it from the room detail page (`rooms/[id]/page.tsx`).

- [ ] **Step 3: GlobalSearch + NotificationBell**

Both render cross-property rows:
- `GlobalSearch.tsx:196,285`: rows include the room/booking property id — use `currencyFor`; if a row genuinely has no property id, fall back to `formatMoney(x)` (EUR).
- `NotificationBell.tsx:286-287` formats payment amounts client-side from realtime payloads: the payment row carries `booking_id` only — resolve via the already-fetched notifications metadata if present; otherwise leave EUR fallback and add the server-side fix in Task 11 (notifications API titles), which is the user-visible text.

- [ ] **Step 4: Verify + commit**

```bash
pnpm tsc --noEmit
git add src/app/manager/rooms src/app/manager/calendar/page.tsx src/components/manager/SeasonalPricing.tsx src/components/manager/GlobalSearch.tsx src/components/manager/NotificationBell.tsx
git commit -m "feat(manager): per-property currency on rooms/calendar/pricing/search/bell"
```

---

### Task 10: Stats — per-currency segments (no more EUR+CHF sums)

**Files:**
- Modify: `src/app/api/stats/route.ts`
- Modify: `src/app/manager/stats/page.tsx:228,250,271,284,292,347,392`

- [ ] **Step 1: API groups by currency**

In `src/app/api/stats/route.ts`:
1. After `getScopedPropertyIds` (line ~40), fetch the currency map:

```typescript
const { data: props } = await supabase
  .from("properties").select("id, currency").in("id", targetIds);
const currencyOf = new Map((props ?? []).map((p) => [p.id, normalizeCurrency(p.currency)]));
```
2. Every aggregation that sums `b.total` (periodTotal lines ~78-89, totalRevenue line ~110, channels lines ~166-178, top rooms) becomes grouped by `currencyOf.get(b.rooms.property_id)`. Implement once:

```typescript
type Segment = { currency: BookingCurrency; periodTotal: number; prevPeriodTotal: number; totalRevenue: number; adr: number; chart: ...; channels: ...; topRooms: ... };
```
Build a `Map<BookingCurrency, rows[]>` first, then run the existing aggregation logic per bucket (extract the current aggregation body into a local function `aggregate(rows): Omit<Segment,"currency">` and call it per currency — pure refactor, no math changes).
3. Response shape (backward-compatible): keep all existing flat fields computed from the **first** (or only) segment, plus:

```typescript
return NextResponse.json({ ...firstSegment, currency: firstSegment.currency, segments });
```
Occupancy/non-money KPIs stay global (computed once over all rows, as today).

- [ ] **Step 2: Stats page renders segments**

In `src/app/manager/stats/page.tsx`:
- Replace the seven hardcoded `€` sites with `currencySymbol(seg.currency)` / `formatMoney(x, seg.currency)`.
- Render: `data.segments.map((seg) => ...)` around the money-KPI block (revenue cards, chart, channels, top rooms). With one segment (the overwhelmingly common case) the page looks identical to today, just with the right symbol.
- When `data.segments.length > 1`, show a DS `Alert` (variant info) above the blocks: new i18n key `stats.mixedCurrencies` = EN "These properties use different currencies — totals are shown per currency." (+ IT/DE/FR translations).

- [ ] **Step 3: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run
pnpm dev   # stats page renders for an EUR-only account, identical to before
git add src/app/api/stats/route.ts src/app/manager/stats/page.tsx src/lib/i18n/translations.ts
git commit -m "feat(stats): per-currency segments — never sum EUR+CHF"
```

---

### Task 11: Emails, guest cancel page, server notifications, Slack

**Files:**
- Modify: `src/lib/email/booking-confirmation.ts` (interface + lines 281,374,382)
- Modify: `src/lib/email/payment-receipt.ts` (interface + lines 33,37-38,57,86,95)
- Modify: `src/lib/email/balance.ts` (same pattern — locate the `€`/`&euro;` sites)
- Modify: callers of the three email builders (grep `sendBookingConfirmation|payment-receipt|balance` in `src/app/api/**`) — pass `currency`
- Modify: `src/app/booking/cancel/page.tsx:110-111,201,215,300-302`
- Modify: `src/app/api/notifications/route.ts:261,278`
- Modify: Slack strings — `src/app/api/stripe/refund/route.ts:148`, `src/app/api/bookings/charge-balance/route.ts:157`, `src/app/api/cron/charge-balances/route.ts:164`, `src/app/api/stripe/webhook/route.ts:308`

- [ ] **Step 1: Email data interfaces gain `currency`**

In each of the three email modules:

```typescript
import { formatMoney, type BookingCurrency } from "@/lib/currency";
// interface: add
currency?: BookingCurrency; // default EUR — callers predating CHF keep working
```
Replace every `€${x}` / `&euro;${x.toFixed(2)}` with `${formatMoney(x, data.currency ?? "EUR", { decimals: 2 })}` (receipts always 2 decimals). HTML-escaping note: `formatMoney` output contains no HTML-unsafe chars (digits, `€`, `CHF`, `’`, `.`, `,`) — safe to interpolate where `&euro;` was; keep `escapeHtml` wrappers where they already wrap the *amount expression*, applying them to the formatted string.

- [ ] **Step 2: Callers pass the property currency**

For each call site found by:
```bash
grep -rn "sendBookingConfirmation\|buildPaymentReceipt\|payment-receipt\|email/balance" src/app/api --include="*.ts" -l
```
the surrounding handler already loads the booking → room → property (or can add `currency` to an existing property select). Pass `currency: normalizeCurrency(property.currency)`.

- [ ] **Step 3: Guest cancel page**

`src/app/booking/cancel/page.tsx`: the cancel API response includes the booking/property — add `currency` to that API's property select and response, store in page state, replace the five `€${...}` sites with `formatMoney(x, currency, { decimals: 2 })`.

- [ ] **Step 4: Server notification titles + Slack**

- `notifications/route.ts:261,278`: the route builds payment/refund titles; it has booking → room → property reach — fetch `currency` and use `formatMoney(Number(p.amount), cur, { decimals: 0 })`.
- The four Slack strings: same — each handler already has (or adds to its select) the property row; replace `€${amount}` with `formatMoney(amount, cur, { decimals: 2 })`. These are host/ops-facing; wrong currency here misreports real money.

- [ ] **Step 5: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run
git add src/lib/email src/app/booking/cancel/page.tsx src/app/api
git commit -m "feat(currency): CHF-aware emails, cancel page, notifications, Slack alerts"
```

---

### Task 12: Sweep, guard, architecture map, ship

**Files:**
- Modify: `docs/architecture.html` (schema change note)
- Possibly modify: stragglers found by the sweep

- [ ] **Step 1: Grep sweep for leftover hardcoded booking-money €**

```bash
grep -rn "€\|&euro;" src --include="*.ts" --include="*.tsx" \
  | grep -v -E "src/app/(it|de|fr|\(legal\))/|src/components/marketing/|src/app/demo-property/|geo-pricing|FeatureGate|billing|src/lib/i18n/translations" \
  | grep -v "__tests__"
```
Expected: only matches that are Bedly-subscription pricing or static legal/demo copy. Any booking-money straggler → fix with the established pattern, same commit.

- [ ] **Step 2: Full test suite + lint**

```bash
pnpm vitest run && pnpm lint && pnpm tsc --noEmit
```
Expected: all green.

- [ ] **Step 3: Update `docs/architecture.html`**

Per the CLAUDE.md maintenance rule (major schema change): add `country`/`currency` to the properties node + a note on the currency flow (column → checkout/widget/scope/emails/stats). Open the file locally to verify rendering before committing.

- [ ] **Step 4: Staging smoke test**

Push to `main` (auto-deploys staging). On staging:
1. Set a test property to `country=CH, currency=CHF` via Settings → General.
2. Widget: prices show `CHF 1'250.00`-style; complete a Stripe test checkout → PaymentIntent currency `chf`.
3. Booking appears in manager list/detail with CHF amounts; stats show a CHF segment (or the mixed-currency Alert if the account also has EUR properties).
4. Booking-confirmation email renders CHF.

- [ ] **Step 5: Final commit + push**

```bash
git add docs/architecture.html
git commit -m "docs(architecture): properties.country/currency + currency flow"
git push
```
Announce: testable on **staging.bedly.io**. Production at next promote (apply migration 099 to prod DB first — migration-parity rule).

---

## Self-review notes

- **Spec coverage:** country column (T1/T5/T6), currency chain audit (T3/T4/T8/T9/T11), mixed-currency stats (T10), Intl formatting (T2), module-gating prerequisite is *deliberately deferred* to sub-project 4 per spec ordering.
- **Type consistency:** `BookingCurrency`, `normalizeCurrency`, `formatMoney`, `currencySymbol`, `currencyFor` are defined once (T2/T7) and referenced with those exact names throughout.
- **Known judgment calls:** EUR keeps compact legacy rendering (no app-wide visual diff); `bookings.currency` snapshot rejected (YAGNI); NotificationBell client-side fallback is EUR because the server-built title (T11) is what users actually read.
