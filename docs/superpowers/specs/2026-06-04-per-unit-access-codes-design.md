# Spec — Per-unit access codes (consolidated keybox management)

**Date:** 2026-06-04
**Origin:** Pilot host Nadia (Orange Blossom Apartments) has a second apartment with its own keybox and couldn't find where to set a second access code.

## Problem

A property's guest access code (keybox code + instructions) can already be configured at two levels:
- **Property default** — `property.access_info` (`{code, instructions}` JSONB), edited in Settings → Check-in.
- **Per-unit override** — `room.access_info` (same shape, migration 076 / Issue #215), edited in the individual room edit form.

The access-code release logic already resolves `room.access_info ?? property.access_info` (`src/lib/checkin/release-access.ts`). So a distinct keybox per apartment is **already supported end-to-end** — but it is **not discoverable**: a host sets the single property-level code in Check-in settings and never realises each unit has its own override buried in the room form. For an `entire_unit` property like Orange Blossom (2 rooms = 2 apartments: "Moon", "Sun"), the host thinks "there is no way to add a second keybox."

**Goal:** let a host manage all per-apartment access codes from one screen — the Check-in settings — without opening each room form. No new backend or schema; this surfaces and consolidates an existing capability.

## Scope decisions (from brainstorming)

- **Consolidated management** in Settings → Check-in (chosen over a minimal pointer-only fix).
- **Approach A — shared/per-unit toggle** (chosen over always-per-unit): supports both hosts who use one code for everything and hosts who use a code per apartment, without redundancy.
- **Out of scope:** global "room"→"apartment" terminology rename; smart-lock API integration (codes/instructions stay manual, as today).

## Data model (no migration)

Reuse the existing columns and release logic unchanged:
- `property.access_info` — shared/default code.
- `room.access_info` — per-unit override.
- Release: `room.access_info ?? property.access_info` (unchanged).

"Units" = the property's **active** rooms (each bookable unit, for both `entire_unit` and `room_by_room` models).

### Single-source-of-truth invariant (the delicate part)

To avoid ambiguity between the shared code and per-unit overrides, exactly one source is populated per mode:

| Mode | `property.access_info` | each `room.access_info` |
|------|------------------------|--------------------------|
| **shared** | `{code, instructions}` | `null` (cleared for ALL active rooms) |
| **per_unit** | `null` | `{code, instructions}` per unit (or `null` if not yet configured) |

Mode is inferred from current data on load:
1. `property.access_info` populated → `shared`
2. else any active room has `access_info.code` → `per_unit`
3. else → `shared` (empty, the default)

Switching **shared → per_unit** on save sets `property.access_info = null` and writes each unit's code. Switching **per_unit → shared** sets `property.access_info` and clears every room override. This is a deliberate, explicit data change driven by the host's toggle choice.

## UI — Settings → Check-in

The block renders only when `checkin_type = 'self'` (concierge mode hides access codes, forced `null`, as today).

- **1 active unit:** single code + instructions field → writes `property.access_info`. Identical to today (no toggle shown).
- **>1 active units:** a segmented control **"Stesso codice per tutti" | "Un codice per appartamento"** (DS segmented control / RadioGroup), initial state from `inferAccessMode`:
  - **Stesso:** one code + instructions field.
  - **Per appartamento:** a list of units (labelled by room name — sidesteps the "stanza" confusion), each with a code field + optional collapsible instructions. An "Apply to all" helper pre-fills every unit from the first/shared value. A unit left empty shows a subtle "no code set yet" hint (the cron simply won't release that unit's code until set — existing `no_access_info_configured` behaviour).

Labels: reuse/add i18n keys under `settings.access.*` (EN/IT/DE/FR). Unit rows use the room name verbatim.

## Save flow

- The Check-in settings page additionally loads the property's active rooms (`GET /api/rooms?propertyId=…`, existing) → `[{id, name, access_info}]`.
- New server action **`setPropertyAccessCodes(propertyId, mode, payload)`** (in `src/lib/actions/`) writes atomically per the invariant:
  - `shared`: update `property.access_info = {code, instructions}`; update all active rooms `access_info = null`.
  - `per_unit`: update `property.access_info = null`; update each room `access_info = {code, instructions} | null`.
  - Auth: manager, ownership-checked (the host owns the property) — mirror the ownership guard used by other manager mutations (`getOwnedPropertyIds`).
- Integrates with the existing Property-settings save pattern (`useDirtyForm` + `StickySaveBar`). The access block participates in the dirty state; saving the settings form triggers `setPropertyAccessCodes` alongside the existing property update. (If cleaner, the access block can save through its own call within the same Save action — implementation detail for the plan.)

## Testable core (pure, extracted)

Extract to a small pure module (e.g. `src/lib/checkin/access-codes.ts`) so the logic is unit-tested without the DB/UI:
- `inferAccessMode(propertyAccessInfo, rooms): 'shared' | 'per_unit'`
- `buildAccessWrite(mode, sharedInput, perUnitInputs): { propertyAccessInfo: AccessInfo | null, roomUpdates: Array<{ roomId: string, accessInfo: AccessInfo | null }> }`

where `AccessInfo = { code: string, instructions: string }` and empty code/instructions normalise to `null`.

Tests:
- `inferAccessMode`: property code set → shared; no property code + a room code → per_unit; nothing → shared.
- `buildAccessWrite` shared → property set + all rooms null.
- `buildAccessWrite` per_unit → property null + per-room values; empty unit → that room null.
- Integration: `setPropertyAccessCodes` persists both tables per the invariant + rejects a non-owner (403).

## Error handling / edge cases

- Concierge mode → access block hidden; `setPropertyAccessCodes` is a no-op / not called (access_info stays null).
- Inactive rooms excluded from the unit list (they aren't bookable units).
- Switching modes is explicit (driven by the toggle); the destructive clear of the other source is intended. Pre-fill per-unit fields from the shared code when switching shared→per_unit so the host starts from the known code rather than blanks.
- Single-unit property: no toggle, behaves exactly as today.

## Files (anticipated)

- `src/lib/checkin/access-codes.ts` (new) — pure `inferAccessMode` + `buildAccessWrite` + types.
- `src/lib/checkin/__tests__/access-codes.test.ts` (new).
- `src/lib/actions/properties.ts` or a new `access-codes` action (new/modify) — `setPropertyAccessCodes`.
- `src/components/manager/AccessCodesSection.tsx` (new) — the unit-aware block.
- `src/app/manager/settings/property/page.tsx` (modify) — load active rooms, mount `AccessCodesSection`, wire into the existing save.
- `src/lib/i18n/translations.ts` (modify) — `settings.access.*` keys (EN/IT/DE/FR).

## Out of scope

- Global terminology rename (room → apartment/unit).
- Smart-lock / Nuki API integration (manual codes only).
- Per-unit check-in *type* (self/concierge stays property-level).
