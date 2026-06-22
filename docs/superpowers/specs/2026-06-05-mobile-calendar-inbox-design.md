# Spec — Mobile calendar (agenda + day toggle) & Inbox layout fix

**Date:** 2026-06-05
**Origin:** Manager-dashboard UX review. (a) The Calendar week view on a 390px phone uses `grid-cols-[70px_repeat(7,1fr)]` → ~30px cells with clipped text, effectively unusable. (b) The Inbox split layout uses brittle fixed offsets (`top-[73px] bottom-[73px]`) that break if the header height changes.

## Decision (calendar validated via visual companion)

- **Desktop:** keep the existing week + month grids unchanged.
- **Mobile (`<lg`):** replace the compressed grid with two phone-native views, switchable via a toggle:
  - **Agenda (default):** vertical list grouped by day; each booking is a tappable card tagged Arrivo / Partenza / In-corso.
  - **Giorno singolo (toggle):** pick a day → status of every room that day.
- **Inbox:** replace the hardcoded pixel offsets with a flex/`100dvh`-based layout (or a shared header-height CSS var) so the split panes are robust.

## Architecture / components

### Mobile calendar
`src/app/manager/calendar/page.tsx` currently branches week/month. Add a mobile branch:
- New `src/components/manager/calendar/AgendaView.tsx` — groups the page's already-loaded bookings by `check_in`/active date into day sections; renders the existing `StatusBadge` + a card per booking with an arrival/departure/stay tag derived from the date vs booking range. Tapping a card opens the existing booking detail (same handler the grid cells use).
- New `src/components/manager/calendar/DayView.tsx` — a day switcher (horizontal day chips) + a list of rooms with each room's occupancy for the selected day (reuses the availability data the calendar already computes).
- A small segmented toggle (Agenda / Giorno) shown only on mobile; persists the choice in `localStorage` (key `calendar_mobile_view`, default `agenda`). Desktop ignores it.
- The week/month grid components render only at `lg+` (wrap the current mobile grid so it no longer shows on phones).

**Data:** both mobile views consume the SAME data the calendar page already fetches (bookings + availability for the visible range) — no new API. Date math reuses the existing helpers (`nightsBetween`/range logic already in the page).

### Inbox layout
`src/app/manager/inbox/page.tsx`: replace `top-[73px] bottom-[73px]` (and any sibling hardcoded offsets) with a flex column that fills the content area:
- Wrap the split in a container `flex min-h-0 h-[calc(100dvh-var(--manager-header-h))]` (or a `flex-1 min-h-0` inside the existing `<main>` flex column), so the conversation list + message pane scroll independently without magic numbers.
- Define `--manager-header-h` once in the manager layout (the header is `h-16` = 4rem) and reference it, OR restructure so the inbox simply flexes to fill `main` (preferred — no var needed if `main` is already a flex column with known height). Pick the approach that drops ALL hardcoded `[73px]` values.

## Scope
- In: mobile Agenda + Day views + toggle; gating the grid to desktop; Inbox de-hardcoding.
- Out: desktop calendar redesign, month-view changes, calendar drag/extend logic (unchanged), inbox messaging logic.

## Error / edge cases
- No bookings in range → Agenda shows the standard empty state; Day view shows all rooms as "Libera".
- Toggle default `agenda`; invalid/missing localStorage → agenda.
- Booking spanning the visible range edges → tag logic: check-in day = Arrivo, check-out day = Partenza, in-between = In-corso.
- Inbox on very short viewports → panes still scroll; no overlap with header/bottom-tab-bar.

## Testing
- Agenda: groups bookings by day; derives Arrivo/Partenza/In-corso correctly for a multi-night booking; empty state when none.
- Day view: given availability data, marks occupied vs free rooms for the selected day; day switcher changes the selected day.
- Toggle: persists to localStorage; defaults to agenda.
- Inbox: render test asserts no `[73px]`-style hardcoded offset remains (grep-level) and the container uses the flex/dvh approach.

## Files
- Create: `src/components/manager/calendar/AgendaView.tsx` (+ test), `src/components/manager/calendar/DayView.tsx` (+ test).
- Modify: `src/app/manager/calendar/page.tsx` (mobile branch + toggle, grid → `lg` only), `src/app/manager/inbox/page.tsx`, `src/app/manager/layout.tsx` (only if a header-height CSS var is chosen), `src/lib/i18n/translations.ts` (Agenda/Giorno + tag labels), `CLAUDE.md`.

## Out of scope
- Reworking the desktop week/month grids.
- A new availability endpoint (reuse existing data).
