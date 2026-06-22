# Spec — DS tokenization + accessibility/visual pass

**Date:** 2026-06-05
**Origin:** Manager-dashboard review found (a) consistency smells violating the "no hardcoded values / no arbitrary Tailwind" rule — OTA brand colors as arbitrary classes (`bg-[#FF5A5F]`, `bg-[#003580]`, `bg-[#FBAF17]`, `bg-[#3B5998]`) on Stats (reused for the Bookings channel column), plus scattered arbitrary sizes (`h-[400px]`, `top-[73px]`/`bottom-[73px]`, `min-h-[80px]`, `min-h-[48px] max-h-[200px]`); and (b) a few real accessibility/visual gaps. The DS foundation is otherwise solid (root-applied Airbnb theme, tokenized colors, focus-visible rings present, semantic StatusBadge variants). These are targeted polish fixes, not a redesign.

## Decision

- Extract **OTA channel colors** into one typed constant and consume it everywhere a channel is displayed (Stats channel breakdown + Bookings channel column + anywhere else).
- Replace **arbitrary one-off sizes** with DS tokens / sensible standard utilities, or with a documented CSS variable where a real layout dependency exists (header height).
- This is a low-risk, mechanical sweep — no visual change intended (same rendered pixels, sourced from tokens/constants).

## Architecture

### OTA colors
`src/lib/channels.ts` (new):
```ts
export const OTA_CHANNELS = {
  direct:  { label: "Diretto",      color: "var(--ota-direct)" },
  airbnb:  { label: "Airbnb",       color: "var(--ota-airbnb)" },
  booking: { label: "Booking.com",  color: "var(--ota-booking)" },
  expedia: { label: "Expedia",      color: "var(--ota-expedia)" },
  vrbo:    { label: "Vrbo",         color: "var(--ota-vrbo)" },
} as const;
export type ChannelKey = keyof typeof OTA_CHANNELS;
export function channelMeta(key: string): { label: string; color: string };
```
Define the brand hexes once as CSS custom properties in `src/styles/ds-tokens.css` (`--ota-airbnb: #FF5A5F;` etc.) so they're themeable and never inlined in components. Components use `style={{ backgroundColor: channelMeta(k).color }}` or a tiny `ChannelDot`/`ChannelBadge` component — never `bg-[#...]`.

(Brand-of-third-parties hexes are fixed by those brands, so they live as named CSS vars — the rule is "declared once, referenced by name," not "must map to the Airbnb theme palette.")

### Arbitrary sizes
- `top-[73px] bottom-[73px]` (Inbox) → handled by the mobile-calendar/inbox spec (flex/dvh); if that ships first, this spec just verifies none remain.
- `h-[400px]` (notifications skeleton), `min-h-[80px]`/`min-h-[72px]` (calendar cells), `min-h-[48px] max-h-[200px]` (AI textarea), `min-h-[4px]` (stats progress), `min-h-[44px]` (room-form button): replace with the nearest standard utility (`h-96`, `min-h-12`, etc.) or, where a specific pixel value is genuinely needed, a named token in `ds-tokens.css` + a utility. Each replacement must keep the same rendered size.

### Guardrail
Add the arbitrary-value/`!`-modifier check to the DS pre-commit mental checklist note in `CLAUDE.md` (already a user rule) and, optionally, a lint rule or a grep CI check that fails on new `bg-[#`/`-[NNpx]` under `src/app/manager` + `src/components/manager` (stretch; not required to ship).

## Accessibility & visual pass

### A1 — Fix the muted-foreground contrast fail
`text-muted-foreground/60` (and any `/50`,`/70`) on white drops the muted gray from ~5:1 (passes AA) to ~1.9:1 (**fails AA** for small text). Used in Sidebar section labels (`src/components/manager/Sidebar.tsx`) and `TodayArrivalsWidget.tsx`. Fix: drop the opacity modifier — use the full `text-muted-foreground` token (still visually subtle, passes AA). Grep for `muted-foreground/[0-9]` under `src/app/manager` + `src/components/manager` and convert each.

### A2 — Label icon-only buttons
Add `aria-label` to icon-only controls missing one — confirmed: the Rooms grid/list view toggle (`src/app/manager/rooms/page.tsx`). Sweep the manager surface for `<Button …>` / `<button>` whose only child is an icon and no `aria-label`/visible text; label each (localized where the page has i18n). Pairs naturally with the new view-toggle in the ListPageToolbar spec — ensure that component's toggle options carry labels.

### A3 — Colorblind-safe room status
Room-status dots use red (occupied) / green (available) / blue (cleaning) — the classic deuteranopia trap; the legend helps but the dots alone aren't distinguishable. Make status distinguishable **without relying on hue**: differentiate by fill/shape (e.g. occupied = solid primary, available = outlined/neutral, cleaning = ringed) or add a tiny glyph, keeping a legend. Applies to the home Room Status widget (`src/app/manager/home/page.tsx`) and anywhere the same dot pattern appears. Use tokens (no hardcoded hex).

### V1 — Primary-pink usage discipline (visual hierarchy)
The Rausch pink primary is loud (right for the consumer booking page; flattening on a dense dashboard when every CTA/active state/badge is pink). No token change. Establish + apply the rule: **one** `variant="default"` (pink) primary action per view; demote secondary actions to `outline`/`secondary`/`ghost`. Audit the manager pages and reduce multi-primary screens to a single pink CTA. Document the rule in `CLAUDE.md` (DS usage) so it sticks. This is a usage sweep, not a component change.

## Scope
- In: OTA color constant + CSS vars + component consumption; replacing the enumerated arbitrary sizes; the A1–A3 a11y fixes + V1 pink-usage sweep on the manager surface; doc notes.
- Out: a full-codebase arbitrary-value purge (target the manager dashboard + enumerated cases); the optional CI lint gate; dark mode (explicitly deferred); changing the primary color token itself.

## Testing
- `channelMeta`: returns the right label+color per known key; a safe fallback for unknown channels.
- Grep assertion (test or CI): no `bg-[#` under `src/app/manager`/`src/components/manager` after the sweep; the enumerated `-[NNpx]` values are gone (or justified + tokenized); **no `muted-foreground/[0-9]`** remains (A1).
- A2: a grep/lint check that flags icon-only buttons without `aria-label` on the touched pages (or a manual checklist); spot-check with the accesslint audit on a rendered page if available.
- A3: room-status states are distinguishable in grayscale (manual: desaturate the widget, confirm occupied/available/cleaning still differ by fill/shape).
- Visual: spot-check Stats channel breakdown + Bookings channel column render identically post-tokenization.

## Files
- Create: `src/lib/channels.ts` (+ test).
- Modify: `src/styles/ds-tokens.css` (OTA vars + any size tokens), `src/app/manager/stats/page.tsx`, `src/app/manager/bookings/page.tsx` (channel column), `src/app/manager/settings/notifications/page.tsx`, `src/app/manager/calendar/page.tsx`, `src/app/manager/ai/page.tsx`, `src/components/manager/rooms/room-form.tsx`, `src/components/manager/Sidebar.tsx` + `src/components/manager/TodayArrivalsWidget.tsx` (A1), `src/app/manager/rooms/page.tsx` (A2), `src/app/manager/home/page.tsx` (A3 room-status), the manager pages touched by the V1 pink-usage sweep, `CLAUDE.md`.

## Out of scope
- Re-theming OTA brand colors (they're fixed by the brands).
- Codebase-wide arbitrary-value elimination beyond the manager surface + enumerated cases.
- Dark mode (deferred per decision).
- Changing the primary color token (V1 is usage discipline, not a token change).
