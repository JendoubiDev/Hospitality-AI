# Mobile Calendar (Agenda + Day) & Inbox Layout Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Replace the cramped mobile week-grid with two phone-native calendar views (Agenda default + Day, toggle-switchable), keeping the desktop week/month grids unchanged; and de-hardcode the Inbox split layout.

**Architecture:** Two new app-level components under `src/components/manager/calendar/` consume the SAME data the calendar page already fetches (rooms + bookings + blocks). The page gains a mobile branch (`lg:hidden`) with an Agenda/Day toggle persisted in localStorage; the grid is gated to `lg+`. Inbox swaps `top-[73px] bottom-[73px]` for a flex/`100dvh` layout.

**Tech Stack:** Next.js client components, DS components, Vitest.

**Spec:** `docs/superpowers/specs/2026-06-05-mobile-calendar-inbox-design.md`

**Note:** the calendar page (`src/app/manager/calendar/page.tsx`) is large. Implementers MUST read it to learn the real `Booking`/`Room`/`Block` types, the existing data fetch, the week/month `view` state, the `getBookingsForDay`/`getWeekDays`/`getMonday` helpers, the `StatusBadge`, and the booking-detail/popover handler. Reuse those — do NOT refetch or redefine types.

---

## Task 1: `AgendaView` (mobile, default)

**Files:** Create `src/components/manager/calendar/AgendaView.tsx` + `__tests__/AgendaView.test.tsx`.

A vertical list grouped by day for the visible week range. Each booking → a tappable card with an Arrivo / Partenza / In-corso tag derived from the day vs the booking's [check_in, check_out) range.

- [ ] **Step 1:** Read `src/app/manager/calendar/page.tsx` to import the real `Booking`/`Room` types (or define a minimal prop type matching them) and reuse `getBookingsForDay` + the date helpers. Determine the booking-detail open handler the grid cells use.

- [ ] **Step 2: failing test** `__tests__/AgendaView.test.tsx` — render with a 2-night booking spanning the week; assert: a day section appears for each day in range; the check-in day shows an "arrival" tag, the check-out day a "departure" tag, in-between an "in-corso" tag; empty range → empty-state node.
```tsx
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AgendaView } from "../AgendaView";
// Build a minimal days array + a booking; assert tag derivation. Mirror the page's Booking shape.
```
(Construct the props to match the real `Booking` shape you read in Step 1. Assert the tag-derivation function's output via rendered text — use the i18n keys you add, or test a pure `dayTag(date, booking)` helper you export.)

- [ ] **Step 3:** Implement. Export a pure helper `dayTag(dayISO, checkInISO, checkOutISO): "arrival" | "departure" | "stay"` (check-in day → arrival, check-out day → departure, strictly-between → stay) and the `AgendaView` component:
  - Props: `{ days: Date[]; bookings: Booking[]; rooms: Room[]; onOpenBooking: (b: Booking) => void; locale }`.
  - For each day, list its bookings (via `getBookingsForDay`/equivalent) as cards: guest name + room + nights/price + a tag Badge (arrival=success, departure=warning, stay=info/secondary) + the room name; tap → `onOpenBooking`.
  - Empty range (no bookings in any day) → the existing empty-state pattern (`py-12 flex flex-col items-center`).
  - i18n keys `calendar.tagArrival/tagDeparture/tagStay`, `calendar.agendaEmpty` (en/it/de/fr).
  - DS components only; tokens only (no hex/arbitrary values).

- [ ] **Step 4:** GREEN + `npx tsc --noEmit`.
- [ ] **Step 5:** commit `git commit -m "feat(calendar): mobile AgendaView"`

---

## Task 2: `DayView` (mobile, toggle)

**Files:** Create `src/components/manager/calendar/DayView.tsx` + test.

A day switcher (horizontal day chips for the visible week) + a list of rooms with each room's occupancy for the selected day.

- [ ] **Step 1: failing test** — given rooms + a booking occupying room A on the selected day, assert room A shows occupied (guest name) and a free room shows "Libera".
- [ ] **Step 2:** Implement:
  - Props: `{ days: Date[]; rooms: Room[]; bookings: Booking[]; blocks?: Block[]; onOpenBooking: (b: Booking) => void; locale }` + internal `selectedDay` state (default = today if in range else first day).
  - Day chips row (the week's days) — selecting sets `selectedDay`.
  - For each room: resolve the booking covering `selectedDay` (reuse `getBookingForCell`/equivalent from the page) → show guest name (tap → `onOpenBooking`) or "Libera" (success/neutral). Respect `blocks` (blocked → show as unavailable) if the page does.
  - i18n `calendar.free` (en "Free"/it "Libera"/…). Tokens only.
- [ ] **Step 3:** GREEN + tsc.
- [ ] **Step 4:** commit `git commit -m "feat(calendar): mobile DayView"`

---

## Task 3: Wire the mobile branch + toggle into the calendar page

**Files:** `src/app/manager/calendar/page.tsx` + `src/lib/i18n/translations.ts`.

- [ ] **Step 1:** Read the render structure. The existing week/month grid (the `min-w-[390px]` horizontal-scroll wrapper + grid) must render only at `lg+` — wrap it so it's `hidden lg:block` (it already may branch on `view`; keep week/month logic, just gate visibility to desktop).
- [ ] **Step 2:** Add a mobile branch (`lg:hidden`) above/below the grid:
  - A small segmented toggle (Agenda / Giorno) — `view` here is a NEW `mobileCalView` state, default `"agenda"`, persisted in `localStorage` key `calendar_mobile_view` (read on mount, SSR-safe). Desktop ignores it.
  - Render `<AgendaView .../>` or `<DayView .../>` based on `mobileCalView`, passing the page's `days` (week range), `rooms`, `bookings`, `blocks`, the booking-open handler, and `locale`.
  - Keep the week navigation (prev/next/today) working on mobile so Agenda/Day follow the visible week. (Reuse the existing nav component.)
- [ ] **Step 3:** i18n `calendar.viewAgenda`/`calendar.viewDay` (en/it/de/fr). Add the mobile toggle labels.
- [ ] **Step 4:** Verify: `npx tsc --noEmit` clean; `npx eslint src/app/manager/calendar/page.tsx` clean; `npx vitest run` green. Manual intent: desktop unchanged (week/month grid); mobile shows Agenda by default with a Giorno toggle; the cramped 7-col grid no longer appears on phones.
- [ ] **Step 5:** commit `git commit -m "feat(calendar): mobile Agenda/Day branch + toggle; grid desktop-only"`

---

## Task 4: Inbox layout de-hardcode

**Files:** `src/app/manager/inbox/page.tsx`.

- [ ] **Step 1:** Read the two `fixed inset-0 top-[73px] bottom-[73px] lg:bottom-0 lg:left-64 flex overflow-hidden` wrappers (lines ~249, ~269). The `[73px]` values hardcode the header (4rem=64px... actually 73px includes border) + bottom-tab-bar heights.
- [ ] **Step 2:** Replace with a robust layout that fills the content area without magic numbers. Preferred: since the manager `<main>` is already a flex column under a known-height header, restructure the inbox so its root is `flex-1 min-h-0 flex overflow-hidden` inside `main` (no `fixed`, no `[73px]`). If `fixed` is needed for the split-scroll behavior, compute offsets from a CSS var: define `--manager-header-h` (and `--manager-bottombar-h`) once in the manager layout and use `top-[var(--manager-header-h)] bottom-[var(--manager-bottombar-h)] lg:bottom-0`. Pick whichever cleanly removes ALL `[73px]` literals while preserving: independent scroll of the conversation list + message pane, the `lg:left-64` sidebar offset, and no overlap with header/bottom-tab-bar.
- [ ] **Step 3:** Verify `grep -n "\[73px\]" src/app/manager/inbox/page.tsx` → none. `npx tsc --noEmit` clean; full suite green. Manual: inbox split still works on desktop + mobile, panes scroll independently, no header/bar overlap.
- [ ] **Step 4:** commit `git commit -m "fix(inbox): de-hardcode layout offsets (flex/css-var, no [73px])"`

---

## Task 5: Verify + docs

- [ ] **Step 1:** `rm -rf .next/dev/types .next/types && npx vitest run && npx tsc --noEmit && npx eslint src/components/manager/calendar src/app/manager/calendar/page.tsx src/app/manager/inbox/page.tsx`.
- [ ] **Step 2:** `CLAUDE.md` note: mobile calendar (Agenda default + Day toggle, grid desktop-only) + inbox de-hardcoded. `docs/architecture.html`: add the calendar mobile components if tracked.
- [ ] **Step 3:** commit `git commit -m "docs: mobile calendar + inbox layout fix"`

---

## Self-Review notes
- **Spec coverage:** Agenda → T1; Day → T2; page wiring + toggle + grid-desktop-only → T3; inbox → T4; verify/docs → T5.
- **App-level only:** new components in `src/components/manager/calendar/*`; no `src/components/ui/*` edits.
- **Data reuse:** both views consume the page's existing rooms/bookings/blocks + helpers; no new API.
- **Now unblocks #1's deferred mobile view-toggle** (the toolbar view-toggle was hidden on mobile pending this — calendar mobile no longer cramped, but re-exposing the toggle is OUT OF SCOPE here unless trivial; leave for a follow-up).
- **Verify-at-exec:** real Booking/Room/Block types + helper names; the booking-open handler; whether `blocks` affects occupancy; the exact week-range `days` array the page computes; inbox flex vs css-var choice.
