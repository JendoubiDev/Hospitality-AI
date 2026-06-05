# Spec — Tokenize hardcoded DS values (OTA colors + arbitrary sizes)

**Date:** 2026-06-05
**Origin:** Manager-dashboard review found consistency smells that violate the project's "no hardcoded values / no arbitrary Tailwind" rule: OTA brand colors embedded as arbitrary classes (`bg-[#FF5A5F]`, `bg-[#003580]`, `bg-[#FBAF17]`, `bg-[#3B5998]`) on Stats (and reused for the Bookings channel column), plus scattered arbitrary sizes (`h-[400px]`, `top-[73px]`/`bottom-[73px]`, `min-h-[80px]`, `min-h-[48px] max-h-[200px]`, etc.). `top-[73px]` is also functionally brittle (hardcoded header height).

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

## Scope
- In: OTA color constant + CSS vars + component consumption; replacing the enumerated arbitrary sizes; doc note.
- Out: a full-codebase arbitrary-value purge (target the manager dashboard + the enumerated cases); the optional CI lint gate.

## Testing
- `channelMeta`: returns the right label+color per known key; a safe fallback for unknown channels.
- Grep assertion (test or CI): no `bg-[#` under `src/app/manager`/`src/components/manager` after the sweep; the enumerated `-[NNpx]` values are gone (or justified + tokenized).
- Visual: spot-check Stats channel breakdown + Bookings channel column render identically.

## Files
- Create: `src/lib/channels.ts` (+ test).
- Modify: `src/styles/ds-tokens.css` (OTA vars + any size tokens), `src/app/manager/stats/page.tsx`, `src/app/manager/bookings/page.tsx` (channel column), `src/app/manager/settings/notifications/page.tsx`, `src/app/manager/calendar/page.tsx`, `src/app/manager/ai/page.tsx`, `src/components/manager/rooms/room-form.tsx`, `CLAUDE.md`.

## Out of scope
- Re-theming OTA brand colors (they're fixed by the brands).
- Codebase-wide arbitrary-value elimination beyond the manager surface + enumerated cases.
