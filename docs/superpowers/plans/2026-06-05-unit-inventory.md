# Unit Inventory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-unit kind (`room` | `unit`) on the rooms table, dynamic "Camere/Appartamenti/Alloggi" lexicon across manager UI + widget, `booking_model` deprecated in place.

**Architecture:** A new `rooms.unit_kind` column replaces `properties.booking_model` as the structural signal. A pure lexicon module derives the display term from in-scope inventory; `t()` gains placeholder interpolation; a `useUnitLexicon()` hook feeds manager pages from the scope provider. Setup wizard and RoomForm become kind-adaptive; the widget derives aggregation and labels from unit data.

**Tech Stack:** Next.js App Router, Supabase (migrations via MCP `apply_migration`), Zod, vitest, i18n via `src/lib/i18n/translations.ts`.

**Spec:** `docs/superpowers/specs/2026-06-05-unit-inventory-design.md`

**Conventions for every task:** run `pnpm test` + `pnpm lint` before each commit; commit + push to `main` (staging) after each task. Migration numbering: 096 is taken (`096_properties_archived_at.sql`) — this project uses **097**.

---

## Phase 1 — Schema + booking_model decommission

### Task 1: Migration 097 — `rooms.unit_kind` + `rooms.bathrooms` + backfill

**Files:**
- Create: `supabase/migrations/097_rooms_unit_kind.sql`

- [ ] **Step 1: Write the migration**

```sql
-- 097_rooms_unit_kind.sql
-- Unit inventory (spec docs/superpowers/specs/2026-06-05-unit-inventory-design.md).
-- unit_kind: 'room' = camera inside a hosted structure (B&B, hotel, farm stay);
--            'unit' = self-contained accommodation (apartment, villa, dependance).
-- Replaces properties.booking_model as the structural signal. booking_model is
-- deprecated in place (kept, not dropped — same approach as ros1000_*).

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS unit_kind text NOT NULL DEFAULT 'room'
  CHECK (unit_kind IN ('room', 'unit'));

-- Apartment listings conventionally show guests · bedrooms · bathrooms.
-- bedrooms already exists (migration 034, nullable).
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS bathrooms smallint;

-- Backfill: booking_model is the reliable signal — property_type is not,
-- because a villa can be room_by_room. All rows of entire_unit properties
-- (including the synthetic "Entire place" rows) become 'unit'.
UPDATE rooms r
SET unit_kind = 'unit'
FROM properties p
WHERE r.property_id = p.id
  AND p.booking_model = 'entire_unit';

COMMENT ON COLUMN rooms.unit_kind IS
  'room | unit. Structural signal for inventory; replaces properties.booking_model.';
COMMENT ON COLUMN rooms.bathrooms IS
  'Bathroom count for unit_kind=unit listings. NULL for plain rooms.';
COMMENT ON COLUMN properties.booking_model IS
  'DEPRECATED 2026-06 (spec 2026-06-05-unit-inventory): no code reads or writes this. Unit semantics live on rooms.unit_kind.';
```

- [ ] **Step 2: Apply to staging**

Apply via the Supabase MCP tool `apply_migration` against the **staging** project (`agtahelcbqaqhwaqqius`), name `097_rooms_unit_kind`, query = file content. (Production gets it at promote time — note it in the PR/commit body.)

- [ ] **Step 3: Verify backfill on staging**

Run via `execute_sql` on staging:

```sql
SELECT p.booking_model, r.unit_kind, count(*)
FROM rooms r JOIN properties p ON p.id = r.property_id
GROUP BY 1, 2 ORDER BY 1, 2;
```

Expected: every `entire_unit` row pairs with `unit_kind = 'unit'`; every `room_by_room` row pairs with `'room'`. No other combinations.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/097_rooms_unit_kind.sql
git commit -m "feat(db): rooms.unit_kind + bathrooms, backfill from booking_model (mig 097)"
```

### Task 2: TypeScript types

**Files:**
- Modify: `src/lib/supabase/types.ts` (PropertyType/BookingModel live here)
- Modify: `src/lib/supabase/database.types.ts` (rooms Row/Insert/Update)

- [ ] **Step 1: Add `UnitKind` and deprecate `BookingModel` in `src/lib/supabase/types.ts`**

Below the existing `export type BookingModel = "entire_unit" | "room_by_room";` (line 14):

```ts
/** @deprecated 2026-06 — no code reads or writes booking_model. Use rooms.unit_kind. */
export type BookingModel = "entire_unit" | "room_by_room";

/** Structural kind of a bookable inventory row (migration 097).
 *  'room' = camera inside a hosted structure; 'unit' = self-contained accommodation. */
export type UnitKind = "room" | "unit";
```

(Move the deprecation JSDoc onto the existing line; do not duplicate the type.)

- [ ] **Step 2: Add `unit_kind` + `bathrooms` to the rooms types in `database.types.ts`**

In the `rooms` table types, add to `Row`: `unit_kind: string;` and `bathrooms: number | null;` — to `Insert`/`Update`: `unit_kind?: string;` and `bathrooms?: number | null;`. Follow the exact formatting of neighbouring fields (e.g. `bedrooms`).

- [ ] **Step 3: Typecheck + commit**

```bash
pnpm tsc --noEmit
git add src/lib/supabase/types.ts src/lib/supabase/database.types.ts
git commit -m "feat(types): UnitKind + rooms.unit_kind/bathrooms; deprecate BookingModel"
```

### Task 3: Setup API writes `unit_kind`, stops writing `booking_model`

**Files:**
- Modify: `src/app/api/setup/route.ts`
- Test: `src/app/api/setup/__tests__/route.test.ts`

- [ ] **Step 1: Extend the failing test**

In the existing setup route test, find the test(s) asserting the property/room insert payloads. Add assertions:
- entire_unit payload → room insert includes `unit_kind: "unit"`; property insert does **not** include `booking_model`.
- room_by_room payload → room inserts include `unit_kind: "room"`.

Follow the existing mock pattern in that file (it mocks `createAdminClient`). Example assertion shape:

```ts
expect(roomInsertSpy).toHaveBeenCalledWith(
  expect.objectContaining({ unit_kind: "unit" })
);
expect(propertyInsertSpy).toHaveBeenCalledWith(
  expect.not.objectContaining({ booking_model: expect.anything() })
);
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm vitest run src/app/api/setup` — expected: FAIL on the new assertions.

- [ ] **Step 3: Implement**

In `src/app/api/setup/route.ts`:

1. Add `unit_kind` to the `RoomInsert` type (line 24): `unit_kind: "room" | "unit";`
2. In the entire_unit branch (line 64): add `unit_kind: "unit",` to the pushed object. In the room_by_room branch (line 78): add `unit_kind: "room",`.
3. In the property insert (line 106): **remove** the `booking_model: bookingModel,` line (keep `property_type`). The DB default (`room_by_room`) fills the deprecated column — nothing reads it.
4. In the room insert loop (line 147): add `unit_kind: room.unit_kind,`.

- [ ] **Step 4: Run tests, commit**

Run: `pnpm vitest run src/app/api/setup` — expected: PASS.

```bash
git add src/app/api/setup/route.ts src/app/api/setup/__tests__/route.test.ts
git commit -m "feat(setup): write rooms.unit_kind, stop persisting booking_model"
```

### Task 4: Hub API aggregates from units, not booking_model

**Files:**
- Modify: `src/app/api/host/[handle]/route.ts:48-106`
- Modify: `src/app/h/[handle]/page.tsx` (uses booking_model — check with `grep -n booking_model src/app/h/[handle]/page.tsx` and remove that branching the same way)
- Test: `src/app/api/host/[handle]/__tests__/route.test.ts`

- [ ] **Step 1: Update tests first**

The existing tests cover the two booking_model branches. Rewrite them in unit terms:
- property whose rooms are all `unit_kind: "room"` → `maxGuests` = sum of `max_guests`, `bedrooms` = room count.
- single row `unit_kind: "unit"` (`bedrooms: 3`) → `maxGuests` = that row's `max_guests`, `bedrooms` = 3.
- mixed (2 rooms + 1 unit) → `maxGuests` = sum across all rows; `bedrooms` = roomCount + sum of unit bedrooms (a plain room counts as 1 bedroom).

Update the mocked rooms select to include `unit_kind` and stop providing `booking_model` on properties.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run src/app/api/host` — expected: FAIL.

- [ ] **Step 3: Implement**

In `route.ts`:
1. Properties select (line 50-52): remove `booking_model` from the select string.
2. Rooms select (line 74): add `unit_kind` → `"property_id, price, max_guests, bedrooms, photos, active, unit_kind"`.
3. Replace the aggregation (lines 98-106) with:

```ts
    // Aggregation from unit data (spec 2026-06-05): every row is independently
    // bookable, so capacity is additive. A plain room counts as 1 bedroom; a
    // self-contained unit contributes its own bedroom count.
    const maxGuests = propertyRooms.reduce((sum, r) => sum + (r.max_guests ?? 0), 0);
    const bedrooms = propertyRooms.reduce(
      (sum, r) => sum + (r.unit_kind === "unit" ? (r.bedrooms ?? 1) : 1),
      0,
    );
```

4. Apply the equivalent change in `src/app/h/[handle]/page.tsx` wherever it branches on `booking_model` (same additive rule).

- [ ] **Step 4: Run tests, commit**

Run: `pnpm vitest run src/app/api/host` — expected: PASS.

```bash
git add src/app/api/host/[handle]/ src/app/h/[handle]/page.tsx
git commit -m "feat(hub): aggregate capacity from unit_kind instead of booking_model"
```

### Task 5: PATCH /api/properties/[id] — drop booking_model + guard

**Files:**
- Modify: `src/app/api/properties/[id]/route.ts`
- Modify: `src/lib/validations.ts:417-420`
- Test: `src/app/api/properties/[id]/__tests__/route.test.ts`

- [ ] **Step 1: Update tests**

Remove/replace the tests covering the 409 active-bookings guard and bookingModel updates. Keep/add: `propertyType` change succeeds even with active bookings; unknown fields rejected; ownership 403 unchanged.

- [ ] **Step 2: Implement**

1. `src/lib/validations.ts`: change `updatePropertyTypeSchema` to:

```ts
// PATCH /api/properties/[id] — property type is a display category + default
// unit kind for new units. No structural impact, no booking guard (spec 2026-06-05).
export const updatePropertyTypeSchema = z.object({
  propertyType: propertyTypeSchema,
});
```

2. `src/app/api/properties/[id]/route.ts`: remove `ACTIVE_BOOKING_STATUSES` (line 7), the `bookingModel` destructure + "Nothing to update" branch (lines 30-33), the entire booking-guard block (lines 54-76), and `booking_model` from both selects (lines 43, 86). The patch object becomes `{ property_type: propertyType }`.

- [ ] **Step 3: Run tests, commit**

Run: `pnpm vitest run src/app/api/properties` — expected: PASS.

```bash
git add src/app/api/properties/[id]/ src/lib/validations.ts
git commit -m "feat(api): property type change is cosmetic — drop booking_model guard"
```

### Task 6: PropertyTypePicker + Settings + Setup page — remove the model toggle

**Files:**
- Modify: `src/components/setup/PropertyTypePicker.tsx`
- Modify: `src/app/manager/settings/property/page.tsx` (state ~lines 102-105, `handleSaveType` ~356-381, render ~575-600)
- Modify: `src/app/setup/page.tsx` (state line 131, `isEntireUnit` line 172, payload lines 267-299, picker usage 333-337, draft save/restore)
- Modify: `src/lib/i18n/translations.ts` (`property.typeBlockedNote` and `setup.bookingModel.*` keys removed)

- [ ] **Step 1: Simplify PropertyTypePicker**

Replace the whole component with the model-free version. `DEFAULT_UNIT_KIND` is exported for the setup page and RoomForm:

```tsx
"use client";

import type { PropertyType } from "@/lib/supabase/types";
import type { UnitKind } from "@/lib/supabase/types";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

type Category = {
  type: PropertyType;
  labelKey: TranslationKey;
  icon: string;
  descriptionKey: TranslationKey;
};

const CATEGORIES: Category[] = [
  { type: "bnb",            labelKey: "setup.types.bnb.label",            icon: "🍃", descriptionKey: "setup.types.bnb.description" },
  { type: "boutique_hotel", labelKey: "setup.types.boutique_hotel.label", icon: "🏨", descriptionKey: "setup.types.boutique_hotel.description" },
  { type: "apartment",      labelKey: "setup.types.apartment.label",      icon: "🏡", descriptionKey: "setup.types.apartment.description" },
  { type: "villa",          labelKey: "setup.types.villa.label",          icon: "🏖", descriptionKey: "setup.types.villa.description" },
  { type: "farm_stay",      labelKey: "setup.types.farm_stay.label",      icon: "🌾", descriptionKey: "setup.types.farm_stay.description" },
  { type: "other",          labelKey: "setup.types.other.label",          icon: "✨", descriptionKey: "setup.types.other.description" },
];

// Default kind for NEW units of a property of this type. Each unit can
// override in its own form — that's what enables mixed inventory.
export const DEFAULT_UNIT_KIND: Record<PropertyType, UnitKind> = {
  bnb: "room",
  boutique_hotel: "room",
  farm_stay: "room",
  apartment: "unit",
  villa: "unit",
  other: "unit",
};

interface Props {
  selectedType: PropertyType | null;
  onChange: (type: PropertyType) => void;
}

export default function PropertyTypePicker({ selectedType, onChange }: Props) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3">
      {CATEGORIES.map((cat) => {
        const isSelected = selectedType === cat.type;
        return (
          <button
            key={cat.type}
            type="button"
            onClick={() => onChange(cat.type)}
            className={cn(
              "flex flex-col items-start gap-2 rounded-xl border-2 p-4 text-left transition-all min-h-[112px]",
              isSelected
                ? "border-primary bg-primary/5"
                : "border-border bg-background hover:border-primary/30"
            )}
          >
            <span className="text-2xl" aria-hidden>{cat.icon}</span>
            <div className="space-y-0.5">
              <div className="font-semibold text-sm text-foreground">{t(cat.labelKey)}</div>
              <div className="text-xs text-muted-foreground leading-snug">{t(cat.descriptionKey)}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Settings property page**

Remove `bookingModel`/`originalModel` state, `typeDirty` becomes `propertyType !== originalType`, `handleSaveType` body sends `JSON.stringify({ propertyType })`, picker usage becomes `<PropertyTypePicker selectedType={propertyType} onChange={setPropertyType} />`, and **delete** the `{t("property.typeBlockedNote")}` paragraph (keep `property.typeLabel`). Remove the now-unused `BookingModel` import.

- [ ] **Step 3: Setup page (minimal Phase-1 adaptation — full restructure is Task 13)**

In `src/app/setup/page.tsx`:
1. `import PropertyTypePicker, { DEFAULT_UNIT_KIND } from "@/components/setup/PropertyTypePicker";`
2. Delete `bookingModel` state (line 131). Replace line 172 with:
   ```ts
   const isEntireUnit = propertyType != null && DEFAULT_UNIT_KIND[propertyType] === "unit";
   ```
3. Picker usage (lines 333-337): `onChange={(typ) => setPropertyType(typ)}`, drop `selectedModel`.
4. `canProceed` step 0: `return propertyType !== null;`
5. `handleCreate` guard: `if (!propertyType) return;` — the payload still sends the V2 discriminator computed from the default: `bookingModel: isEntireUnit ? ("entire_unit" as const) : ("room_by_room" as const)` (the setup API maps it to `unit_kind`; the V3 schema in Task 14 removes this bridge).
6. `saveDraft` payload: drop `bookingModel`.

Known temporary limitation (until Task 13): villa/other hosts can't pick room-by-room in setup. Acceptable on staging for the few days between phases.

- [ ] **Step 4: Remove dead i18n keys**

Delete from `translations.ts`: `property.typeBlockedNote`, `setup.bookingModel.question`, `setup.bookingModel.entire`, `setup.bookingModel.entireHint`, `setup.bookingModel.rooms`, `setup.bookingModel.roomsHint`. Run `pnpm tsc --noEmit` to catch any other consumer.

- [ ] **Step 5: Verify + commit**

Run: `pnpm test && pnpm lint && pnpm tsc --noEmit`. Then `pnpm dev` → check `/manager/settings/property` (type picker saves without note) and `/setup` step 0→2 for both a B&B and an apartment.

```bash
git add -A && git commit -m "feat(ui): remove booking-model toggle — type sets default unit kind"
```

---

## Phase 2 — Lexicon + manager UI

### Task 7: `t()` placeholder interpolation

**Files:**
- Modify: `src/lib/i18n/translations.ts:2502-2506`
- Modify: `src/lib/i18n/context.tsx`
- Test: create `src/lib/i18n/__tests__/translate-params.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { t } from "../translations";

describe("t() params interpolation", () => {
  it("replaces every occurrence of a placeholder", () => {
    // home.andMore already contains {count} in all locales
    expect(t("home.andMore", "it", { count: 3 })).toBe("e altre 3");
  });
  it("leaves unknown placeholders intact when params omitted", () => {
    expect(t("home.andMore", "it")).toBe("e altre {count}");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run src/lib/i18n` — expected: FAIL (t accepts 2 args).

- [ ] **Step 3: Implement**

`translations.ts`:

```ts
export function t(
  key: TranslationKey,
  locale: Locale,
  params?: Record<string, string | number>
): string {
  const entry = translations[key];
  if (!entry) return key;
  let out: string = entry[locale] || entry.en;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      out = out.split(`{${k}}`).join(String(v));
    }
  }
  return out;
}
```

`context.tsx`: change the type and the binding:

```ts
type I18nContextType = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
};
// ...
const t = (key: TranslationKey, params?: Record<string, string | number>) =>
  translate(key, locale, params);
```

(Existing call sites pass 1 arg — fully backward compatible. Call sites doing manual `.replace("{n}", ...)` keep working; converting them is out of scope.)

- [ ] **Step 4: Run tests, commit**

Run: `pnpm vitest run src/lib/i18n` — PASS. `git add -A && git commit -m "feat(i18n): t() placeholder params"`

### Task 8: Lexicon module

**Files:**
- Create: `src/lib/i18n/unit-lexicon.ts`
- Test: create `src/lib/i18n/__tests__/unit-lexicon.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from "vitest";
import { deriveUnitTerm, getUnitForms } from "../unit-lexicon";

const P = (propertyType: string, room: number, unit: number) => ({
  propertyType: propertyType as never,
  unitKinds: { room, unit },
});

describe("deriveUnitTerm", () => {
  it("all rooms → room", () => {
    expect(deriveUnitTerm([P("bnb", 4, 0)])).toBe("room");
  });
  it("all units on apartment properties → apartment", () => {
    expect(deriveUnitTerm([P("apartment", 0, 3)])).toBe("apartment");
  });
  it("all units on a villa → accommodation", () => {
    expect(deriveUnitTerm([P("villa", 0, 1)])).toBe("accommodation");
  });
  it("mixed kinds in one property → accommodation", () => {
    expect(deriveUnitTerm([P("farm_stay", 4, 1)])).toBe("accommodation");
  });
  it("aggregate scope, homogeneous apartments → apartment", () => {
    expect(deriveUnitTerm([P("apartment", 0, 2), P("apartment", 0, 1)])).toBe("apartment");
  });
  it("aggregate scope, B&B + apartments → accommodation", () => {
    expect(deriveUnitTerm([P("bnb", 3, 0), P("apartment", 0, 2)])).toBe("accommodation");
  });
  it("0 units: falls back to property_type default", () => {
    expect(deriveUnitTerm([P("bnb", 0, 0)])).toBe("room");
    expect(deriveUnitTerm([P("apartment", 0, 0)])).toBe("apartment");
    expect(deriveUnitTerm([P("villa", 0, 0)])).toBe("accommodation");
  });
  it("empty scope → accommodation", () => {
    expect(deriveUnitTerm([])).toBe("accommodation");
  });
});

describe("getUnitForms", () => {
  it("declines per locale with capitals and indefinite article", () => {
    expect(getUnitForms("room", "it")).toEqual({
      singular: "camera", plural: "camere",
      singularCap: "Camera", pluralCap: "Camere",
      indef: "una camera", indefCap: "Una camera",
    });
    expect(getUnitForms("apartment", "de").indef).toBe("eine Wohnung");
    expect(getUnitForms("accommodation", "fr").plural).toBe("logements");
    expect(getUnitForms("apartment", "en").indef).toBe("an apartment");
  });
});
```

- [ ] **Step 2: Run to verify failure** — `pnpm vitest run src/lib/i18n` → FAIL (module missing).

- [ ] **Step 3: Implement `src/lib/i18n/unit-lexicon.ts`**

```ts
// Dynamic inventory lexicon (spec 2026-06-05-unit-inventory-design.md).
// Pure module — shared by the manager hook (useUnitLexicon) and the guest
// widget (which has no scope provider). No React imports here.

import type { Locale } from "./translations";
import type { PropertyType, UnitKind } from "@/lib/supabase/types";

export type UnitTerm = "room" | "apartment" | "accommodation";

export type UnitForms = {
  singular: string;
  plural: string;
  singularCap: string;
  pluralCap: string;
  /** Indefinite article + noun ("una camera", "eine Wohnung", "an apartment").
   *  Carries the gender/article so interpolated phrases stay grammatical. */
  indef: string;
  indefCap: string;
};

export type InventoryProperty = {
  propertyType: PropertyType | null;
  unitKinds: { room: number; unit: number };
};

// Default kind for NEW units of a property of this type (mirrors
// PropertyTypePicker.DEFAULT_UNIT_KIND — single source here, re-exported there).
export const DEFAULT_UNIT_KIND: Record<PropertyType, UnitKind> = {
  bnb: "room",
  boutique_hotel: "room",
  farm_stay: "room",
  apartment: "unit",
  villa: "unit",
  other: "unit",
};

const LEXICON: Record<UnitTerm, Record<Locale, { singular: string; plural: string; indef: string }>> = {
  room: {
    en: { singular: "room", plural: "rooms", indef: "a room" },
    it: { singular: "camera", plural: "camere", indef: "una camera" },
    de: { singular: "Zimmer", plural: "Zimmer", indef: "ein Zimmer" },
    fr: { singular: "chambre", plural: "chambres", indef: "une chambre" },
  },
  apartment: {
    en: { singular: "apartment", plural: "apartments", indef: "an apartment" },
    it: { singular: "appartamento", plural: "appartamenti", indef: "un appartamento" },
    de: { singular: "Wohnung", plural: "Wohnungen", indef: "eine Wohnung" },
    fr: { singular: "appartement", plural: "appartements", indef: "un appartement" },
  },
  accommodation: {
    en: { singular: "unit", plural: "units", indef: "a unit" },
    it: { singular: "alloggio", plural: "alloggi", indef: "un alloggio" },
    de: { singular: "Unterkunft", plural: "Unterkünfte", indef: "eine Unterkunft" },
    fr: { singular: "logement", plural: "logements", indef: "un logement" },
  },
};

/** Derive the display term from the in-scope inventory. Aggregate scope just
 *  feeds the combined list — homogeneous apartment hosts still see "Appartamenti". */
export function deriveUnitTerm(inScope: InventoryProperty[]): UnitTerm {
  if (inScope.length === 0) return "accommodation";

  const totalRooms = inScope.reduce((s, p) => s + p.unitKinds.room, 0);
  const totalUnits = inScope.reduce((s, p) => s + p.unitKinds.unit, 0);
  const allApartment = inScope.every((p) => p.propertyType === "apartment");

  // No inventory yet (incomplete setup): fall back to property_type defaults.
  if (totalRooms === 0 && totalUnits === 0) {
    const kinds = new Set(
      inScope.map((p) => DEFAULT_UNIT_KIND[p.propertyType ?? "bnb"]),
    );
    if (kinds.size > 1) return "accommodation";
    if (kinds.has("room")) return "room";
    return allApartment ? "apartment" : "accommodation";
  }

  if (totalUnits === 0) return "room";
  if (totalRooms === 0 && allApartment) return "apartment";
  return "accommodation";
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function getUnitForms(term: UnitTerm, locale: Locale): UnitForms {
  const base = LEXICON[term][locale] ?? LEXICON[term].en;
  return {
    singular: base.singular,
    plural: base.plural,
    singularCap: cap(base.singular),
    pluralCap: cap(base.plural),
    indef: base.indef,
    indefCap: cap(base.indef),
  };
}

/** Convenience: the params object for t() interpolation. */
export function unitParams(forms: UnitForms): Record<string, string> {
  return {
    unit: forms.singular,
    units: forms.plural,
    unitCap: forms.singularCap,
    unitsCap: forms.pluralCap,
    indefUnit: forms.indef,
    indefUnitCap: forms.indefCap,
  };
}
```

Then in `PropertyTypePicker.tsx` replace its local `DEFAULT_UNIT_KIND` with a re-export: `export { DEFAULT_UNIT_KIND } from "@/lib/i18n/unit-lexicon";` (keeps Task 6 imports working).

- [ ] **Step 4: Run tests, commit** — `pnpm vitest run src/lib/i18n` → PASS.

```bash
git add -A && git commit -m "feat(i18n): unit lexicon — deriveUnitTerm + declined forms (4 locales)"
```

### Task 9: Scope payload + `useUnitLexicon()` hook

**Files:**
- Modify: `src/app/manager/layout.tsx:43-58`
- Modify: `src/lib/scope/context.tsx:9` (PropertyOption)
- Create: `src/lib/i18n/use-unit-lexicon.ts`
- Test: extend `src/lib/scope/__tests__/context.test.tsx` only if it breaks (PropertyOption fields are additive/optional)

- [ ] **Step 1: Extend PropertyOption**

`src/lib/scope/context.tsx`:

```ts
export type PropertyOption = {
  id: string;
  name: string;
  propertyType?: string | null;
  unitKinds?: { room: number; unit: number };
};
```

- [ ] **Step 2: Layout loads unit composition**

In `src/app/manager/layout.tsx`, change the properties select to `"id, name, property_type"` and after it add a rooms-count query:

```ts
        const { data: props } = await admin
          .from("properties")
          .select("id, name, property_type")
          .in("id", ownedIds)
          .order("created_at", { ascending: true });

        // Per-property unit_kind composition feeds the dynamic lexicon
        // (Camere / Appartamenti / Alloggi) — spec 2026-06-05.
        const { data: roomRows } = await admin
          .from("rooms")
          .select("property_id, unit_kind")
          .in("property_id", ownedIds);
        const kindCounts = new Map<string, { room: number; unit: number }>();
        for (const r of roomRows ?? []) {
          const c = kindCounts.get(r.property_id as string) ?? { room: 0, unit: 0 };
          if (r.unit_kind === "unit") c.unit += 1;
          else c.room += 1;
          kindCounts.set(r.property_id as string, c);
        }

        initialProperties = (props ?? []).map((p) => ({
          id: p.id as string,
          name: (p.name as string) ?? "Property",
          propertyType: (p.property_type as string) ?? null,
          unitKinds: kindCounts.get(p.id as string) ?? { room: 0, unit: 0 },
        }));
```

- [ ] **Step 3: Create the hook `src/lib/i18n/use-unit-lexicon.ts`**

```ts
"use client";

import { useMemo } from "react";
import { useI18n } from "./context";
import { useScope } from "@/lib/scope/context";
import type { TranslationKey } from "./translations";
import type { PropertyType } from "@/lib/supabase/types";
import {
  deriveUnitTerm,
  getUnitForms,
  unitParams,
  type UnitForms,
  type UnitTerm,
} from "./unit-lexicon";

/** Manager-side lexicon: term derived from the current scope's inventory.
 *  `tu()` is `t()` with {unit}/{units}/{unitCap}/{unitsCap}/{indefUnit}/
 *  {indefUnitCap} pre-filled. Only usable inside PropertyScopeProvider —
 *  the widget uses the pure functions from unit-lexicon.ts directly. */
export function useUnitLexicon(): {
  term: UnitTerm;
  forms: UnitForms;
  tu: (key: TranslationKey, extra?: Record<string, string | number>) => string;
} {
  const { t, locale } = useI18n();
  const { scope, properties } = useScope();

  const term = useMemo(() => {
    const inScope = scope === "all" ? properties : properties.filter((p) => p.id === scope);
    return deriveUnitTerm(
      inScope.map((p) => ({
        propertyType: (p.propertyType as PropertyType | null) ?? null,
        unitKinds: p.unitKinds ?? { room: 0, unit: 0 },
      })),
    );
  }, [scope, properties]);

  const forms = useMemo(() => getUnitForms(term, locale), [term, locale]);

  const tu = (key: TranslationKey, extra?: Record<string, string | number>) =>
    t(key, { ...unitParams(forms), ...extra });

  return { term, forms, tu };
}
```

- [ ] **Step 4: Verify + commit**

`pnpm test && pnpm tsc --noEmit` → PASS. `git add -A && git commit -m "feat(scope): unit-kind composition in scope payload + useUnitLexicon hook"`

### Task 10: Convert core surfaces — nav, rooms page, room form labels

**Files:**
- Modify: `src/components/manager/Sidebar.tsx:37` + label render
- Modify: `src/components/manager/BottomTabBar.tsx:40` + label render
- Modify: `src/app/manager/rooms/page.tsx` (title 170, add button 184/234, empty 231)
- Modify: `src/lib/i18n/translations.ts` (keys below)

- [ ] **Step 1: Nav labels**

In both `Sidebar.tsx` and `BottomTabBar.tsx`: import `useUnitLexicon`, and where the item label renders, special-case the rooms entry:

```tsx
const { forms } = useUnitLexicon();
// in the render loop:
const label = item.labelKey === "nav.rooms" ? forms.pluralCap : t(item.labelKey);
```

(Keep `nav.rooms` as the registry key — it's the route identity, only the visible label changes.)

- [ ] **Step 2: Rooms page key conversions**

Update these keys in `translations.ts` to placeholder text (all 4 locales — exact values):

```ts
"rooms.title": { en: "{unitsCap}", it: "{unitsCap}", de: "{unitsCap}", fr: "{unitsCap}" },
"rooms.addRoom": { en: "Add {indefUnit}", it: "Aggiungi {unit}", de: "{unitCap} hinzufügen", fr: "Ajouter {indefUnit}" },
"rooms.emptyDesc": {
  en: "Add your first {unit} to start receiving bookings.",
  it: "Aggiungi la tua prima unità per iniziare a ricevere prenotazioni.",
  de: "Fügen Sie Ihre erste Einheit hinzu, um Buchungen zu erhalten.",
  fr: "Ajoutez votre premier hébergement pour commencer à recevoir des réservations.",
},
```

⚠️ `rooms.emptyDesc` IT/DE/FR: "prima {unit}" breaks on gender (prima camera / primo appartamento). This is the **hybrid fallback** case from the spec — keep the noun generic in IT/DE/FR ("unità"/"Einheit"/"hébergement") OR promote to per-term variants. Choose generic-noun here; do NOT interpolate gendered adjectives.

In `rooms/page.tsx` switch the call sites to `tu(...)` from `useUnitLexicon()` (title, both add buttons, empty state).

- [ ] **Step 3: Verify visually + commit**

`pnpm dev` → `/manager/rooms` with the demo B&B shows "Camere/Aggiungi camera"; flip a property to apartment data (or use staging Andrea data) to see "Appartamenti".

```bash
git add -A && git commit -m "feat(lexicon): dynamic nav + rooms page labels"
```

### Task 11: Sweep remaining "camera/room" surfaces

**Files:**
- Modify: `src/lib/i18n/translations.ts` (~60 remaining keys)
- Modify: call sites in `src/app/manager/**` and `src/components/manager/**`

- [ ] **Step 1: Build the checklist**

```bash
grep -n '"[a-zA-Z.]*":' src/lib/i18n/translations.ts \
  | grep -iE 'camera|camere|room|rooms|zimmer|chambre|wohnung' > /tmp/lexicon-sweep.txt
```

Triage each hit into: (a) **convert** — manager-facing label referring to inventory units (calendar, stats "Top camere", search, newBooking, home checklist `home.addFirstRoom`, `home.roomStatus`, `empty.statsDesc`, `empty.statsAction`, `empty.statsShareDesc`, `rooms.*` form/dialog keys, duplicate dialog); (b) **skip** — guest-facing widget keys (`widget.*` — Phase 4), compliance/guest-form keys not about inventory, keys where "room" is part of another word.

- [ ] **Step 2: Apply the conversion rule per key**

For each (a) key, per locale:
- Replace the noun with the matching placeholder: standalone plural → `{units}` (capitalized at sentence start → `{unitsCap}`), singular with indefinite article → `{indefUnit}`/`{indefUnitCap}`, bare singular where no article/adjective agreement is needed → `{unit}`.
- **Gender guard:** if the surrounding words agree with the noun's gender (IT articles/adjectives: "la camera", "un'altra camera", "questa camera"; FR "cette chambre", "une autre chambre"; DE adjective endings), do NOT interpolate — rewrite the sentence to avoid agreement (e.g. IT "Seleziona una camera" → "Seleziona: {unit}" is ugly; prefer "Scegli {indefUnit}" which works for all three genders since indef carries the article) or keep a generic noun ("unità"). When neither reads naturally, promote that single key to per-term variants `key.room` / `key.apartment` / `key.accommodation` and pick at the call site via `term` from `useUnitLexicon()`.
- Switch each call site from `t(key)` to `tu(key)` (import `useUnitLexicon`). Server components that can't use the hook (rare — most manager pages are client components): pass `forms` down from the nearest client boundary or leave the key static with the `accommodation` term; note any such case in the commit message.

- [ ] **Step 3: Re-grep to verify completeness**

```bash
grep -rn 'camera\|camere\|Zimmer\|chambre' src/lib/i18n/translations.ts | grep -vE 'widget\.|guestForm|compliance|marketing'
```

Every remaining hit must be a deliberate (b)-skip. List leftovers in the commit body.

- [ ] **Step 4: Tests + visual check + commit**

`pnpm test && pnpm lint && pnpm tsc --noEmit`, then `pnpm dev` → walk Home, Calendar, Stats, Bookings (new booking dialog), Search in IT + DE.

```bash
git add -A && git commit -m "feat(lexicon): sweep remaining manager surfaces to unit placeholders"
```

### Task 12: Adaptive RoomForm + actions + kind badge

**Files:**
- Modify: `src/app/manager/rooms/room-form.tsx`
- Modify: `src/lib/actions/rooms.ts` (createRoom 76-96, updateRoom 148-169)
- Modify: `src/app/manager/rooms/page.tsx` (card badge)
- Modify: `src/app/api/properties` GET handler used by RoomForm's `fetch("/api/properties")` — add `property_type` to its response
- Modify: `src/lib/i18n/translations.ts` (new keys below)

- [ ] **Step 1: New i18n keys**

```ts
"rooms.unitKind.label": { en: "Unit type", it: "Tipo di unità", de: "Einheitstyp", fr: "Type d'unité" },
"rooms.unitKind.room": { en: "Room", it: "Camera", de: "Zimmer", fr: "Chambre" },
"rooms.unitKind.unit": { en: "Entire accommodation", it: "Alloggio intero", de: "Ganze Unterkunft", fr: "Logement entier" },
"rooms.unitKind.hint": { en: "A room lives inside your structure; an entire accommodation is self-contained (apartment, villa, annex).", it: "Una camera è dentro la struttura; un alloggio intero è indipendente (appartamento, villa, dependance).", de: "Ein Zimmer liegt in der Unterkunft; eine ganze Unterkunft ist eigenständig (Wohnung, Villa, Nebengebäude).", fr: "Une chambre fait partie de la structure ; un logement entier est indépendant (appartement, villa, dépendance)." },
"rooms.formBedrooms": { en: "Bedrooms", it: "Camere da letto", de: "Schlafzimmer", fr: "Chambres à coucher" },
"rooms.formBathrooms": { en: "Bathrooms", it: "Bagni", de: "Badezimmer", fr: "Salles de bain" },
```

- [ ] **Step 2: RoomForm changes**

1. Extend `RoomData` (line 30): `unit_kind?: "room" | "unit"; bedrooms?: number | null; bathrooms?: number | null;`
2. New state:
   ```ts
   const [unitKind, setUnitKind] = useState<"room" | "unit">(room?.unit_kind ?? "room");
   const [bedrooms, setBedrooms] = useState(room?.bedrooms?.toString() ?? "1");
   const [bathrooms, setBathrooms] = useState(room?.bathrooms?.toString() ?? "1");
   ```
   Add all three to `currentSnapshot` + deps.
3. Default kind for NEW rooms from the target property's type: extend the `/api/properties` fetch mapping to keep `property_type`, then:
   ```ts
   useEffect(() => {
     if (isEdit || !effectiveTargetId) return;
     const target = propertyOptions.find((p) => p.id === effectiveTargetId);
     if (target?.property_type) setUnitKind(DEFAULT_UNIT_KIND[target.property_type as PropertyType]);
   }, [isEdit, effectiveTargetId, propertyOptions]);
   ```
   (import `DEFAULT_UNIT_KIND` from `@/lib/i18n/unit-lexicon`, `PropertyType` from `@/lib/supabase/types`; `propertyOptions` element type gains `property_type?: string`).
4. Kind selector at the top of the form (right after the property picker block):
   ```tsx
   <div className="flex flex-col gap-1.5">
     <Label>{t("rooms.unitKind.label")}</Label>
     <Select value={unitKind} onValueChange={(v) => setUnitKind(v as "room" | "unit")}>
       <SelectTrigger><SelectValue /></SelectTrigger>
       <SelectContent>
         <SelectItem value="room">{t("rooms.unitKind.room")}</SelectItem>
         <SelectItem value="unit">{t("rooms.unitKind.unit")}</SelectItem>
       </SelectContent>
     </Select>
     <p className="text-xs text-muted-foreground">{t("rooms.unitKind.hint")}</p>
   </div>
   ```
5. Conditional fields: wrap the room-type Select (lines 240-254) in `{unitKind === "room" && (...)}`; in the same grid render for `unitKind === "unit"`:
   ```tsx
   {unitKind === "unit" && (
     <div className="flex flex-col gap-1.5">
       <Label htmlFor="bedrooms">{t("rooms.formBedrooms")}</Label>
       <Input id="bedrooms" name="bedrooms" type="number" min="1" max="50"
         value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} />
     </div>
   )}
   ```
   and next to `size_sqm` add the bathrooms input (same pattern, `name="bathrooms"`, min 0, value/onChange on `bathrooms`), rendered only when `unitKind === "unit"`.
6. `handleSubmit`: `formData.set("unit_kind", unitKind);` and for unit kind `formData.set("type", "Entire place")` (keeps legacy `type` coherent; the select is hidden).

- [ ] **Step 3: Actions**

In both `createRoom` (insert object, line 76) and `updateRoom` (update object, line 148) add:

```ts
      unit_kind: (formData.get("unit_kind") as string) === "unit" ? "unit" : "room",
      bedrooms: numOrNull("bedrooms"),
      bathrooms: numOrNull("bathrooms"),
```

- [ ] **Step 4: Kind badge on mixed inventories**

In `rooms/page.tsx`, where each room card renders its meta line, add (only when the in-scope inventory is mixed — `term === "accommodation"` from `useUnitLexicon()` is the cheap signal):

```tsx
{term === "accommodation" && (
  <Badge variant="secondary">
    {room.unit_kind === "unit" ? t("rooms.unitKind.unit") : t("rooms.unitKind.room")}
  </Badge>
)}
```

(Use the DS `Badge` from `src/components/ui/badge.tsx`; ensure the page's room fetch selects `unit_kind`, `bedrooms`, `bathrooms`.)

- [ ] **Step 5: Verify + commit**

`pnpm test && pnpm lint`, `pnpm dev`: create a unit-kind row in a B&B property → badge appears on both cards, form shows bedrooms/bathrooms, edit round-trips values.

```bash
git add -A && git commit -m "feat(rooms): kind-adaptive form, unit_kind persistence, mixed-inventory badge"
```

---

## Phase 3 — Setup wizard

### Task 13: Unified units flow in `/setup`

**Files:**
- Modify: `src/app/setup/page.tsx`
- Delete: `src/components/setup/EntireUnitForm.tsx`
- Modify: `src/lib/i18n/translations.ts` (step-2 narrative + room-card keys reused with placeholders)

- [ ] **Step 1: Extend RoomData + emptyRoom**

```ts
type RoomData = {
  name: string;
  kind: "room" | "unit";
  type: string;          // room kind only
  bedrooms: string;      // unit kind only
  bathrooms: string;     // unit kind only
  price: string;
  maxGuests: string;
  sizeSqm: string;
  amenities: string;
  description: string;
  emoji: string;
  photos: string[];
};

function emptyRoom(kind: "room" | "unit" = "room"): RoomData {
  return { name: "", kind, type: "Double", bedrooms: "1", bathrooms: "1", price: "", maxGuests: "2", sizeSqm: "", amenities: "", description: "", emoji: "🏠", photos: [] };
}
```

- [ ] **Step 2: Wire defaults + remove the entire-unit branch**

1. Delete `unit` state (line 157), `EntireUnitForm` import, `renderStep2EntireUnit`, and the `isEntireUnit` ternaries in step rendering (line 746), review step (623-682), `canProceed`, `narrativeKeysFor` (pass `defaultKind === "unit"` instead for the narrative branch — keep both narrative variants, they still read better per default kind).
2. When the host picks a type on step 0, seed the list:
   ```ts
   onChange={(typ) => {
     setPropertyType(typ);
     setRooms((prev) =>
       prev.length === 1 && !prev[0].name.trim()
         ? [emptyRoom(DEFAULT_UNIT_KIND[typ])]
         : prev,
     );
   }}
   ```
3. In each room card (renderStep2Rooms): add the kind toggle (same Select as RoomForm Task 12 step 2.4, bound to `room.kind` via `updateRoom(i, "kind", v)`); render the type Select only for `kind === "room"`; render bedrooms + bathrooms inputs only for `kind === "unit"`; for `kind === "unit"` prefill `name` placeholder with `propertyName`.
4. `canProceed` step 2: `rooms.some(r => r.name.trim() && r.price.trim())` (unchanged — name now required for units too; the single-apartment host types the property name once or we prefill: when `DEFAULT_UNIT_KIND[propertyType] === "unit"` and the first card's name is empty on entering step 2, set it to `propertyName`).
5. Review step (renderStep4Preview): single rooms list; for unit-kind entries show `bedrooms · bathrooms · maxGuests · sqm` instead of `type`.
6. Payload (Task 14 shape):
   ```ts
   const payload = {
     ...basePayload,
     units: rooms.filter(r => r.name.trim()).map(r => ({
       name: r.name,
       unitKind: r.kind,
       type: r.kind === "room" ? r.type : undefined,
       bedrooms: r.kind === "unit" ? r.bedrooms : undefined,
       bathrooms: r.kind === "unit" ? r.bathrooms : undefined,
       price: r.price,
       maxGuests: r.maxGuests,
       sizeSqm: r.sizeSqm,
       amenities: r.amenities,
       description: r.description,
       photos: r.photos,
     })),
   };
   ```
7. Draft save/restore: persist the new `rooms` shape; on restore, if a stored draft has the old shape (`unit` key or rooms without `kind`), discard it (`localStorage.removeItem(DRAFT_KEY)`) — drafts are short-lived.
8. Update step-2 narrative/i18n: reuse existing `setup.step3.titleRooms`/`titleEntire` keys; convert `setup.room.title` ("Camera {n}") to `{ en: "Unit {n}", it: "Unità {n}", de: "Einheit {n}", fr: "Unité {n}" }` — setup has no scope provider, so step-2 labels use the **generic** noun, not the lexicon hook.

- [ ] **Step 3: Delete `EntireUnitForm.tsx`**, fix imports, `pnpm tsc --noEmit`.

- [ ] **Step 4: Verify + commit**

`pnpm dev` → run setup end-to-end twice on staging-like local: (a) B&B with 2 rooms, (b) apartment with 3 units (Andrea scenario). Check the created rows' `unit_kind` in the local/staging DB.

```bash
git add -A && git commit -m "feat(setup): unified unit flow — per-unit kind, EntireUnitForm removed"
```

### Task 14: setupSchemaV3 + setup API

**Files:**
- Modify: `src/lib/validations.ts:338-412`
- Modify: `src/app/api/setup/route.ts`
- Test: `src/app/api/setup/__tests__/route.test.ts`

- [ ] **Step 1: Update tests to the V3 payload**

Replace the V2 fixtures with a single `units` array (one room-kind, one unit-kind entry) and assert: room insert rows carry `unit_kind`, `bedrooms`/`bathrooms` only on the unit-kind row, `type: "Entire place"` default for unit kind when `type` omitted, property insert has no `booking_model`. Keep the rollback-on-failure tests.

- [ ] **Step 2: Implement schema**

In `validations.ts`, replace `setupSchemaV2` (and its `entireUnitSchema`/`roomV2Schema` union plumbing) with:

```ts
export const unitKindSchema = z.enum(["room", "unit"]);

const unitV3Schema = z.object({
  name: z.string().min(1).max(200),
  unitKind: unitKindSchema,
  type: z.string().max(50).optional(),                       // room kind
  bedrooms: z.union([z.string(), z.number()]).optional(),    // unit kind
  bathrooms: z.union([z.string(), z.number()]).optional(),   // unit kind
  price: z.union([z.string(), z.number()]),
  maxGuests: z.union([z.string(), z.number()]).optional(),
  sizeSqm: z.union([z.string(), z.number()]).optional(),
  amenities: z.string().max(M).optional().default(""),
  description: z.string().max(M).optional(),
  photos: z.array(z.string().max(500)).optional(),
});

export const setupSchemaV3 = z.object({
  ...setupV2Base,
  units: z.array(unitV3Schema).min(1),
});
```

(`M` and `setupV2Base` already exist in the file; rename `setupV2Base` → `setupBase` if you prefer, updating both references.)

- [ ] **Step 3: Implement route normalization**

In `route.ts`, replace the discriminated branches (lines 62-101) with one loop:

```ts
    const roomInserts: RoomInsert[] = [];
    try {
      for (const [i, u] of parsed.data.units.entries()) {
        const isUnit = u.unitKind === "unit";
        roomInserts.push({
          name: u.name,
          unit_kind: u.unitKind,
          type: isUnit ? "Entire place" : (u.type || "Double"),
          price: toPositiveNumber(u.price, `units[${i}].price`),
          max_guests: u.maxGuests !== undefined && u.maxGuests !== ""
            ? toPositiveNumber(u.maxGuests, `units[${i}].maxGuests`)
            : 2,
          size_sqm: u.sizeSqm !== undefined && u.sizeSqm !== ""
            ? toPositiveNumber(u.sizeSqm, `units[${i}].sizeSqm`)
            : null,
          bedrooms: isUnit && u.bedrooms !== undefined && u.bedrooms !== ""
            ? toPositiveNumber(u.bedrooms, `units[${i}].bedrooms`)
            : null,
          bathrooms: isUnit && u.bathrooms !== undefined && u.bathrooms !== ""
            ? toPositiveNumber(u.bathrooms, `units[${i}].bathrooms`)
            : null,
          amenities: (u.amenities || "").split(",").map((a) => a.trim()).filter(Boolean),
          description: u.description || null,
          photos: u.photos ?? [],
        });
      }
    } catch (err) { /* keep the existing catch body */ }
```

Add `bathrooms: number | null;` to `RoomInsert`, include `bathrooms` in the room insert call, switch the parse to `setupSchemaV3`, drop `bookingModel` from the destructure (line 55). The summary email's "room/rooms" copy can stay — it's host-facing English; optionally s/room/unit/.

- [ ] **Step 4: Run tests, commit**

`pnpm vitest run src/app/api/setup src/lib` → PASS. Also delete any now-unused V2 schema exports and their imports.

```bash
git add -A && git commit -m "feat(setup): schema V3 — flat units array with per-unit kind"
```

---

## Phase 4 — Guest widget

### Task 15: Widget data carries unit fields

**Files:**
- Modify: `src/app/api/rooms/route.ts` (the GET used by `WidgetDataProvider` line 173 — add `unit_kind, bedrooms, bathrooms` to its select and response)
- Modify: the widget property payload endpoint (the `propData` fetch in `WidgetDataProvider.tsx` ~line 174 — add `property_type` to its select/response)
- Modify: `src/components/booking-widget/WidgetDataProvider.tsx` (WidgetRoom type + room mapping ~line 196; expose `propertyType` in context like the existing `propertyLocale`)

- [ ] **Step 1:** Add the three fields to the rooms GET select + the `WidgetRoom` type (`unit_kind: "room" | "unit"; bedrooms: number | null; bathrooms: number | null;`) + the mapping at line 196. Add `property_type` to the property payload + `propertyType: PropertyType | null` to the widget context.

- [ ] **Step 2:** `pnpm tsc --noEmit`, run any widget tests (`pnpm vitest run src/components/booking-widget`), commit:

```bash
git add -A && git commit -m "feat(widget): rooms carry unit_kind/bedrooms/bathrooms; property carries type"
```

### Task 16: Widget labels + unit card metadata

**Files:**
- Modify: `src/components/booking-widget/steps/*` (the room-selection step + dialog header)
- Modify: `src/lib/i18n/translations.ts` (`widget.dialog.rooms`, `widget.room.noRooms`, `widget.room.needMultiple`, `widget.room.singleMode` + any other `widget.*` hits from the Task 11 grep)

- [ ] **Step 1: Derive the term in the widget**

In the room-selection step (find it: `grep -rln "widget.room.noRooms" src/components/booking-widget`), with `rooms` + `propertyType` from the widget context and `locale` from `useWidgetLocale`:

```ts
import { deriveUnitTerm, getUnitForms, unitParams } from "@/lib/i18n/unit-lexicon";

const term = deriveUnitTerm([{
  propertyType: propertyType ?? null,
  unitKinds: {
    room: rooms.filter((r) => r.unit_kind !== "unit").length,
    unit: rooms.filter((r) => r.unit_kind === "unit").length,
  },
}]);
const forms = getUnitForms(term, locale);
const tw = (key: TranslationKey, extra?: Record<string, string | number>) =>
  t(key, { ...unitParams(forms), ...extra });
```

- [ ] **Step 2: Convert the guest-facing keys** (exact values):

```ts
"widget.dialog.rooms": { en: "Choose {indefUnit}", it: "Scegli {indefUnit}", de: "{unitCap} wählen", fr: "Choisir {indefUnit}" },
"widget.room.noRooms": {
  en: "No {units} available for these dates",
  it: "Nessuna disponibilità per queste date",
  de: "Keine Verfügbarkeit für diese Daten",
  fr: "Aucune disponibilité pour ces dates",
},
"widget.room.needMultiple": { en: "Need more than one?", it: "Te ne servono più di una?", de: "Mehr als eine Einheit benötigt?", fr: "Besoin de plusieurs ?" },
```

(IT/DE/FR `noRooms`/`needMultiple` rewritten gender-free per the hybrid rule rather than interpolated. `widget.room.singleMode` similarly: it: "Modalità singola unità" → prefer rewrite "Prenotazione singola".) Convert remaining `widget.*` inventory keys found in the Task 11 grep with the same rule.

- [ ] **Step 3: Unit card metadata**

In the room card component, where room meta renders (type · sqm today), branch:

```tsx
{room.unit_kind === "unit" ? (
  <span>
    {t("widget.room.guestsMeta", { n: room.max_guests })} · {t("rooms.formBedrooms")}: {room.bedrooms ?? 1} · {t("rooms.formBathrooms")}: {room.bathrooms ?? 1}{room.size_sqm ? ` · ${room.size_sqm}m²` : ""}
  </span>
) : (
  /* existing room meta line unchanged */
)}
```

Add `"widget.room.guestsMeta": { en: "{n} guests", it: "{n} ospiti", de: "{n} Gäste", fr: "{n} voyageurs" }` if no equivalent exists (check first: `grep -n "ospiti" src/lib/i18n/translations.ts`).

- [ ] **Step 4: Verify + commit**

`pnpm dev` → open `/book/<property-id>` for a room property and a unit property; check labels in it/en (`?lang=`). Run `pnpm test`.

```bash
git add -A && git commit -m "feat(widget): unit-aware labels and card metadata"
```

### Task 17: Docs + final verification

**Files:**
- Modify: `docs/architecture.html` (CLAUDE.md rule: new column `rooms.unit_kind`, deprecated `booking_model`, new module `unit-lexicon`)
- Modify: `CLAUDE.md` (session notes + DB schema lines mentioning booking_model)

- [ ] **Step 1:** Update `docs/architecture.html` inline JSON nodes: rooms table entry gains `unit_kind`/`bathrooms`; mark `properties.booking_model` deprecated; add `src/lib/i18n/unit-lexicon.ts` to the components/lib layer. Open the file locally to verify rendering.
- [ ] **Step 2:** Full suite: `pnpm test && pnpm lint && pnpm tsc --noEmit` — all green.
- [ ] **Step 3:** Staging smoke after push: new apartment setup end-to-end on staging; mixed property (add a unit to a B&B); manager pages in IT/DE; widget for both kinds. Production migration 097 must be applied at the **next promote** — add this to the promote checklist in the commit/PR body.
- [ ] **Step 4:** Commit + push.

```bash
git add -A && git commit -m "docs: architecture map + CLAUDE.md for unit inventory" && git push origin main
```

---

## Self-review notes (already applied)

- Spec §1 → Tasks 1-6; §2 → Tasks 7-9; §3 → Tasks 10-12; §4 → Tasks 13-14; §5 → Tasks 15-16; §6 edge cases → covered in deriveUnitTerm tests (0 units, mixed, aggregate) + Task 11 grep mitigation; §7 testing → per-task TDD steps.
- Migration number corrected to **097** (spec said 096; `096_properties_archived_at.sql` already exists).
- The `indef` form (article+noun) was added beyond the spec's 4 forms to solve FR/DE/IT gender agreement — it implements the spec's "hybrid fallback" with less key duplication.
- Spec's "Quante {unit}?" wizard copy: setup runs outside the scope provider, so step-2 labels use generic nouns (Unità/Einheit) — consistent with spec §4 "uniform flow", deviation documented in Task 13 step 2.8.
