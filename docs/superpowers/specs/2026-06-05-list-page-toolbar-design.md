# Spec — Unified list-page toolbar + responsive list primitive

**Date:** 2026-06-05
**Origin:** Manager-dashboard UX review. The list pages (Bookings, Rooms, Guests, Tasks) each reinvent their filter row — Bookings uses Tabs, Rooms uses search + two Selects, Tasks uses pills — and Bookings is table-only (8 columns) with no mobile card view, forcing horizontal scroll on phones. Inconsistent with the project's "same pattern everywhere / reusable components" rule.

## Decision (validated via visual companion)

- One **`ListPageToolbar`** component, same anatomy on every list page: **search (left) · filters · view-toggle · primary action (right)**.
- One **responsive list rendering**: **table on desktop, cards on mobile** (a shared pattern, not per-page reinvention).
- On **mobile**, filters collapse into a **"Filtri" button → bottom-sheet** (`ResponsiveDialog`/drawer), not horizontal-scroll pills. Search stays full-width; view-toggle + primary action stay on the row.

## Architecture / components

### `src/components/manager/ListPageToolbar.tsx` (new)
A presentational, controlled component. Props:
```ts
interface ListPageToolbarProps {
  search?: { value: string; onChange: (v: string) => void; placeholder?: string };
  filters?: React.ReactNode;        // desktop: rendered inline; mobile: rendered inside the Filtri sheet
  activeFilterCount?: number;        // shows a badge on the mobile "Filtri" button
  view?: { value: string; onChange: (v: string) => void; options: { value: string; icon: React.ReactNode; label: string }[] };
  action?: React.ReactNode;          // primary CTA (e.g. "+ Nuova prenotazione")
}
```
- **Desktop (`lg+`):** single flex row — search (flex-1) · filters inline · view segmented control · action. All via DS components (`Input`, the existing pill/`Select`, `Button`).
- **Mobile (`<lg`):** row = search (flex-1) + "Filtri" button (with `activeFilterCount` badge) + view-toggle + action (icon or compact). Tapping "Filtri" opens a `ResponsiveDialog` (bottom-sheet) containing the same `filters` node + an "Applica/Azzera" footer.
- No business logic — each page owns its filter state and passes the rendered controls in.

### `src/components/manager/ResponsiveList.tsx` (new)
A thin generic that renders a table on desktop and cards on mobile from the same row data:
```ts
interface ResponsiveListProps<T> {
  items: T[];
  columns: { key: string; header: string; cell: (item: T) => React.ReactNode; hideBelow?: "md" | "lg" }[];
  renderCard: (item: T) => React.ReactNode;   // mobile card body
  rowKey: (item: T) => string;
  onRowClick?: (item: T) => void;
  empty?: React.ReactNode;
}
```
- Desktop: the existing `Table` primitives + the established striping/hover + `hideBelow` column hiding.
- Mobile (`<sm`/`<lg`): maps `renderCard` into the existing card-row pattern.
- Reuses the existing empty-state styling (`py-12 flex flex-col items-center`).

### Migration of the 4 pages
- **Bookings** (`src/app/manager/bookings/page.tsx`): Tabs → `ListPageToolbar` (status as a filter Select/pills inside the toolbar) + `ResponsiveList` (gains the missing mobile card view). Keep the List/Calendar view-toggle as the toolbar's `view`.
- **Rooms**: search + type/status Selects → toolbar `filters`; keep grid/list `view`. List rows via `ResponsiveList` where applicable (grid view stays as-is).
- **Guests**: search → toolbar; table → `ResponsiveList` (replaces the responsive-column-hiding-only approach with a real mobile card).
- **Tasks**: the show-completed/priority pills → toolbar `filters`. (Tasks' grouped-by-section body may stay custom; only the toolbar unifies.)

## Scope

- In: the two new components + migrating the 4 list pages' toolbars; adding mobile card views where missing (Bookings, Guests).
- Out: changing pagination behavior, the Calendar view (separate spec), Inbox (separate spec), the data/API layer, Tasks' section grouping internals.

## Error / edge cases
- Empty filters → toolbar still renders search + action; `activeFilterCount` 0 hides the badge.
- A page with no view-toggle (Guests, Tasks) simply omits `view`.
- Preserve each page's existing URL/cookie filter state; the toolbar is presentational only.

## Testing
- `ListPageToolbar`: renders search/filters/view/action; mobile "Filtri" opens the sheet and shows `activeFilterCount` badge; selecting a view calls `onChange`.
- `ResponsiveList`: desktop renders a table with `hideBelow` columns; mobile renders cards via `renderCard`; empty state when `items` is empty; `onRowClick` fires.
- Per migrated page: a smoke test that the toolbar mounts and filtering still narrows the rendered rows.

## Files
- Create: `src/components/manager/ListPageToolbar.tsx` (+ test), `src/components/manager/ResponsiveList.tsx` (+ test).
- Modify: `bookings/page.tsx`, `rooms/page.tsx`, `guests/page.tsx`, `tasks/page.tsx`, `src/lib/i18n/translations.ts` (Filtri/Applica/Azzera keys), `CLAUDE.md`, `docs/architecture.html`.

## Out of scope
- A full data-grid library. Keep it DS-native + minimal.
- Server-side filtering/pagination changes.
