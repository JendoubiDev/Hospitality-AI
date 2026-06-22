# Unit Inventory — property-type-aware rooms/units model and lexicon

**Date:** 2026-06-05
**Status:** Approved design, pending implementation plan

## Problem

The property type chosen at setup ("Tipo di struttura": B&B, boutique hotel, apartment, villa, farm stay, other) is almost purely cosmetic. The entire manager UI speaks "Camere" regardless: sidebar nav, Rooms page, room form with "Doppia/Singola/A due letti" types, calendar, stats. An apartment host sees the wrong vocabulary everywhere, and the Rooms page shows a single synthetic "Intera struttura" row with a B&B-shaped form.

Worse, the data model forces apartment hosts into one-property-per-apartment: `property_type = 'apartment'` hard-locks `booking_model = 'entire_unit'`, which creates exactly one synthetic room. A host with 3 apartments (pilot host Andrea) must create 3 separate properties — 3 widgets, 3 settings sets, fragmented calendar.

## Decisions (made during brainstorming)

1. **Multiple units in one property.** A host with several apartments models them as N units inside one property — same address, widget, calendar. Multi-property remains for genuinely separate structures.
2. **Unit kind is per-unit, not per-property.** Mixed inventory is supported (agriturismo with 4 rooms + 1 independent apartment; B&B with a dependance). Property type only sets the default kind.
3. **Section terminology is dynamic, derived from real inventory.** "Camere" if only rooms, "Appartamenti" if only apartments, "Alloggi" if mixed or aggregate scope.
4. **`booking_model` is deprecated.** Units are what counts: every unit is independently bookable; an entire villa is simply a property with 1 unit. The entire/room-by-room toggle disappears from setup and settings, and so does the "can't change with active bookings" constraint.
5. **Existing pilot data stays as-is.** Andrea's 3 properties remain a valid setup; if he wants them merged we do it manually via SQL during the pilot. No in-app merge tool.

## 1. Data model (migration 096)

```sql
ALTER TABLE rooms ADD COLUMN unit_kind text NOT NULL DEFAULT 'room'
  CHECK (unit_kind IN ('room','unit'));
ALTER TABLE rooms ADD COLUMN bathrooms smallint; -- nullable
```

- `room` = a room inside a hosted structure (B&B, hotel, farm stay)
- `unit` = a self-contained accommodation (apartment, villa, dependance)

**Backfill:** `unit_kind = 'unit'` for all rows belonging to properties with `booking_model = 'entire_unit'` (including the synthetic "Intera struttura" rows); `'room'` otherwise. `booking_model` is the reliable signal — `property_type` is not, because a villa can be in `room_by_room`.

`bedrooms` already exists (nullable). `bathrooms` is added because apartment listings conventionally show guests · bedrooms · bathrooms.

**`booking_model` deprecation** (same approach as `ros1000_*`): column stays, no code reads or writes it anymore. Consequences:

- The 409 guard in `PATCH /api/properties/[id]` (booking_model change with active bookings) is removed.
- The "Non puoi cambiare tipo o modello di prenotazione…" note in Settings → Property is removed; changing property type becomes purely cosmetic.
- `PropertyTypePicker` no longer sets `booking_model` or exposes the entire/room-by-room toggle (the "flexible" logic dies with it).

**`property_type` unchanged.** It determines the *default* `unit_kind` for new units:

| property_type | default unit_kind |
|---|---|
| `apartment`, `villa`, `other` | `unit` |
| `bnb`, `boutique_hotel`, `farm_stay` | `room` |

Each unit can override the default in its form — this is what enables mixed inventory.

## 2. Dynamic lexicon (`src/lib/i18n/unit-lexicon.ts`)

Pure function `deriveUnitTerm(units, propertyType)` → one of three terms:

| Inventory in scope | Term | IT | EN | DE | FR |
|---|---|---|---|---|---|
| only `room` | `room` | camera/camere | room/rooms | Zimmer/Zimmer | chambre/chambres |
| only `unit` AND all in-scope properties are type `apartment` | `apartment` | appartamento/appartamenti | apartment/apartments | Wohnung/Wohnungen | appartement/appartements |
| mixed kinds, or `unit` on villa/other | `accommodation` | alloggio/alloggi | unit/units | Unterkunft/Unterkünfte | logement/logements |

The term is always derived from the in-scope inventory — aggregate scope ("Tutte le proprietà") simply feeds the combined units and property types into the same function, so a host whose properties are all apartments still sees "Appartamenti" in aggregate.

The lexicon provides declined forms per language: `{ singular, plural, singularCap, pluralCap }`.

**i18n mechanics:** keys use interpolation — `"rooms.addRoom": "Aggiungi {unit}"`, `"calendar.noRooms": "Nessuna {unitCap} disponibile"`. The existing `t()` is extended to fill `{unit}`/`{units}`/`{unitCap}`/`{unitsCap}` placeholders from the active lexicon.

**`useUnitLexicon()` hook:** reads the current scope from `PropertyScopeProvider` (Session 7) plus a per-property `unit_kind` composition added to the properties payload the provider already loads, and passes the in-scope inventory to `deriveUnitTerm`.

**Hybrid fallback:** if an interpolated phrase reads badly in DE/FR (gender/article issues), that single key is promoted to full variants (`key.room` / `key.apartment` / `key.accommodation`). Case by case, not preemptively.

## 3. Manager UI

- Sidebar nav, page title, add button, empty states, search placeholders, stats ("Top camere") — all via lexicon.
- **Inventory page (today "Camere"):** in mixed properties each card shows a kind badge (Camera / Appartamento). No badge when inventory is homogeneous.
- **Adaptive unit form (RoomForm):** a "Tipo di unità" selector at the top (default from property_type). Common fields unchanged (name, photos, price, guests, fees, size, amenities, description, access_info). Conditional fields:
  - `room` → room-type select (Doppia / A due letti / Singola), as today
  - `unit` → bedrooms, bathrooms (room-type select hidden)
- `EntireUnitForm` (setup) merges into this form: one implementation.

## 4. Setup wizard

- `PropertyTypePicker` only sets `property_type` (and thus the default kind).
- Uniform flow: choose structure type → "Quante {unit}?" → repeated unit form with the right lexicon and fields. A single-apartment host fills in 1 unit; Andrea would be 1 property, 3 units.
- The setup API creates rooms with the chosen `unit_kind`.

## 5. Guest widget

- `/api/host/[handle]` stops branching on `booking_model`: the property summary derives from units (1 unit → show its data; N units → list of bookable cards, as today for room_by_room).
- Unit cards show kind-appropriate metadata: room → type + sqm; unit → guests · bedrooms · bathrooms · sqm.
- Guest-facing labels ("Scegli la camera", wizard steps) via the same pure lexicon function (no manager context) + `useWidgetLocale`.
- Booking mechanics unchanged: every unit is independently bookable.

## 6. Edge cases and risks

- **Property with 0 units** (incomplete setup): term derived from property_type alone.
- **Compliance (Alloggiati), emails, stay portal:** use `room.name` and `access_info` — no structural impact, only possible label touch-ups.
- **Existing bookings:** point to `room_id`, untouched. Backfill only labels rows, never changes them.
- **Main risk — forgotten surfaces:** ~77 IT keys contain "camera". Mitigation: systematic grep on `camera|camere|room|rooms|Zimmer|chambre` across all 4 languages as a phase-2 checklist.

## 7. Testing

- Unit tests on `deriveUnitTerm` (homogeneous / mixed / aggregate / 0 units) and per-language declensions.
- Update existing `/api/host/[handle]` aggregation tests.
- Zod tests on `unit_kind`/`bathrooms` in rooms CRUD.
- Manual smoke on staging: new "apartment" setup end-to-end + a mixed property.

## Rollout

Four sequential phases, each shippable to staging:

1. **Schema** — migration 096 + backfill; stop reading/writing `booking_model`; remove PATCH guard.
2. **Lexicon + manager UI** — lexicon helper, dynamic nav/pages/empty states, adaptive unit form.
3. **Setup wizard** — default kind from property type, toggle removed, `EntireUnitForm` merged.
4. **Guest widget** — unit-derived aggregation, dynamic guest-facing labels.

## Out of scope

- In-app property merge tool (manual SQL for pilots if needed).
- Dropping the `booking_model` column (deprecated in place, like `ros1000_*`).
- Any OTA/channel-manager implications.
