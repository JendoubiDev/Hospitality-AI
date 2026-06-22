# DS Tokenization + A11y/Visual Pass — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Remove the real DS smells (hardcoded OTA colors), fix the genuine accessibility gaps (contrast, icon-only labels, colorblind-safe room status), and apply primary-pink usage discipline on the manager dashboard.

**Architecture:** OTA channel colors move to CSS vars + a typed `channels.ts` consumed everywhere a channel renders. A11y fixes are localized edits. The pink-usage pass demotes secondary CTAs to non-primary variants. No token-value redesign; no broad arbitrary-size purge (out of scope per spec — `top-[73px]` is handled in the mobile-calendar-inbox plan).

**Tech Stack:** Tailwind + CSS custom properties (`src/styles/ds-tokens.css`), DS components, Vitest.

**Spec:** `docs/superpowers/specs/2026-06-05-ds-tokenization-design.md`

**Scope note:** Targeted, not a full arbitrary-value sweep. `muted-foreground/NN` is fixed ONLY on readable text (decorative icons/dots/borders at reduced opacity are left as-is).

---

## Task 1: OTA channel colors → tokens + `channels.ts`

**Files:** Create `src/lib/channels.ts` (+ test); modify `src/styles/ds-tokens.css`, `src/app/manager/stats/page.tsx`; check `src/app/manager/bookings/page.tsx` channel display.

- [ ] **Step 1:** Add OTA brand color vars to `src/styles/ds-tokens.css` (inside the base `:root`/`@theme` block, near other color vars — they're brand-fixed hexes, declared once by name):
```css
  --ota-direct:  349 100% 44%;   /* uses brand primary pink for direct */
  --ota-airbnb:  358 100% 67%;   /* #FF5A5F */
  --ota-booking: 215 100% 25%;   /* #003580 */
  --ota-expedia: 41 96% 53%;     /* #FBAF17 */
  --ota-vrbo:    219 41% 48%;     /* #3B5998 */
```
(Use HSL triplets to match the file's convention; the comment documents the source hex. If the file stores raw hex elsewhere, match that style instead.)

- [ ] **Step 2:** Write `src/lib/channels.ts` + failing test `src/lib/__tests__/channels.test.ts`:
```ts
// channels.ts
export const OTA_CHANNELS = {
  direct:  { label: "Diretto",     varName: "--ota-direct" },
  airbnb:  { label: "Airbnb",      varName: "--ota-airbnb" },
  booking: { label: "Booking.com", varName: "--ota-booking" },
  expedia: { label: "Expedia",     varName: "--ota-expedia" },
  vrbo:    { label: "Vrbo",        varName: "--ota-vrbo" },
} as const;
export type ChannelKey = keyof typeof OTA_CHANNELS;
function normalize(raw: string): ChannelKey {
  const k = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (k.includes("airbnb")) return "airbnb";
  if (k.includes("booking")) return "booking";
  if (k.includes("expedia")) return "expedia";
  if (k.includes("vrbo")) return "vrbo";
  return "direct";
}
export function channelMeta(raw: string | null | undefined): { key: ChannelKey; label: string; color: string } {
  const key = normalize(raw ?? "direct");
  return { key, label: OTA_CHANNELS[key].label, color: `hsl(var(${OTA_CHANNELS[key].varName}))` };
}
```
```ts
// channels.test.ts
import { describe, it, expect } from "vitest";
import { channelMeta } from "../channels";
describe("channelMeta", () => {
  it("maps known channels case/format-insensitively", () => {
    expect(channelMeta("Airbnb").key).toBe("airbnb");
    expect(channelMeta("booking.com").key).toBe("booking");
    expect(channelMeta("VRBO").key).toBe("vrbo");
  });
  it("falls back to direct for unknown/empty", () => {
    expect(channelMeta(null).key).toBe("direct");
    expect(channelMeta("walk-in").key).toBe("direct");
  });
  it("returns an hsl(var(--ota-*)) color", () => {
    expect(channelMeta("Airbnb").color).toContain("var(--ota-airbnb)");
  });
});
```
- [ ] **Step 3:** Run RED → implement → GREEN. `npx vitest run src/lib/__tests__/channels.test.ts`.
- [ ] **Step 4:** In `src/app/manager/stats/page.tsx` replace the hardcoded map (lines ~25-29, `"Airbnb": "bg-[#FF5A5F]"`, etc.) — render the channel swatch via `style={{ backgroundColor: channelMeta(name).color }}` instead of the `bg-[#...]` class. Remove the old color map object.
- [ ] **Step 5:** In `src/app/manager/bookings/page.tsx`, if the channel column renders a label/swatch, route it through `channelMeta` for a consistent label+color (no behavior change beyond consistency). If it only shows text, just use `channelMeta(x).label`.
- [ ] **Step 6:** Verify `grep -rn "bg-\[#" src/app/manager` → none. `npx tsc --noEmit` clean.
- [ ] **Step 7:** Commit: `git add ... && git commit -m "refactor(ds): OTA channel colors → tokens + channels.ts"`

---

## Task 2: A1 — fix muted-foreground contrast on readable text

**Files:** `src/components/manager/Sidebar.tsx` (+ any other readable-TEXT hit).

- [ ] **Step 1:** In `src/components/manager/Sidebar.tsx:92`, change `text-muted-foreground/60` → `text-muted-foreground` on the section-label `<p>` (the full token passes AA ~5:1; /60 fails ~1.9:1).
- [ ] **Step 2:** Audit the other `muted-foreground/[0-9]` hits (`grep -rn "muted-foreground/[0-9]" src/app/manager src/components/manager`). Convert ONLY those applied to **readable text** (paragraphs/labels/values). LEAVE decorative ones: icons (`<Icon className="…/30">`), status dots (`bg-muted-foreground/40`), borders (`border-muted-foreground/40`), and punctuation separators (`·`). Document in the commit which were text (changed) vs decorative (left).
- [ ] **Step 3:** `npx tsc --noEmit` + `npx eslint` on touched files clean.
- [ ] **Step 4:** Commit: `git commit -m "fix(a11y): drop muted-foreground opacity on readable text (WCAG AA contrast)"`

---

## Task 3: A2 — aria-labels on icon-only buttons

**Files:** `src/app/manager/rooms/page.tsx` + sweep manager surface.

- [ ] **Step 1:** Add `aria-label` to the Rooms grid/list view-toggle buttons (`rooms/page.tsx` ~line 176-181, the LayoutGrid/List icon buttons). Use localized strings (`t(...)`) — add i18n keys `rooms.viewGrid`/`rooms.viewList` if absent (en/it/de/fr).
- [ ] **Step 2:** Grep the manager surface for icon-only buttons missing a label: `grep -rn "<button\|<Button" src/app/manager src/components/manager` and spot the ones whose only child is an icon with no `aria-label` and no visible text. Add `aria-label` (localized) to each found. Keep the list small + concrete; don't refactor unrelated markup.
- [ ] **Step 3:** `npx tsc --noEmit` clean. (Optional: run the accesslint MCP `audit_html`/`audit_react_component` on the rooms page component if feasible.)
- [ ] **Step 4:** Commit: `git commit -m "fix(a11y): aria-labels on icon-only manager buttons"`

---

## Task 4: A3 — colorblind-safe room status

**Files:** `src/app/manager/home/page.tsx` (Room Status widget) + wherever the same status-dot pattern renders.

- [ ] **Step 1:** Read the Room Status section in `home/page.tsx` (the green/red/blue dots + legend). Make the three states distinguishable WITHOUT relying on hue alone — e.g. available = outlined/neutral ring, occupied = solid (primary), cleaning = solid with a small glyph (or a ring). Keep using tokens (no hardcoded hex). Keep the legend.
- [ ] **Step 2:** Verify in grayscale logic: the three states differ by fill/shape, not only color. Keep the existing colors as a secondary cue.
- [ ] **Step 3:** `npx tsc --noEmit` + `npx eslint` clean.
- [ ] **Step 4:** Commit: `git commit -m "fix(a11y): colorblind-safe room status (fill/shape, not hue alone)"`

---

## Task 5: V1 — primary-pink usage discipline

**Files:** manager pages with multiple primary (pink `variant="default"`) buttons per view; `CLAUDE.md`.

- [ ] **Step 1:** Grep for primary buttons: `grep -rn "variant=\"default\"\|<Button" src/app/manager` and identify VIEWS that render more than one pink primary action simultaneously (e.g. a page with two `Button` default CTAs visible at once). List them.
- [ ] **Step 2:** For each such view, keep ONE pink primary (the main action) and demote the rest to `variant="outline"` / `"secondary"` / `"ghost"` per their importance. Do NOT change destructive buttons. Behavior unchanged — only the variant.
- [ ] **Step 3:** Add a one-line rule to `CLAUDE.md` DS section: "One primary (pink `variant=default`) action per view; secondary actions use outline/secondary/ghost."
- [ ] **Step 4:** `npx tsc --noEmit` clean; `npx vitest run` full suite green.
- [ ] **Step 5:** Commit: `git commit -m "refactor(ds): one primary CTA per view (pink-usage discipline)"`

---

## Task 6: Verify + docs

- [ ] **Step 1:** `rm -rf .next/dev/types .next/types && npx vitest run && npx tsc --noEmit && npx eslint src/lib/channels.ts src/app/manager/stats/page.tsx src/components/manager/Sidebar.tsx src/app/manager/home/page.tsx src/app/manager/rooms/page.tsx` → all green.
- [ ] **Step 2:** `CLAUDE.md`: note the channels token + a11y pass (contrast, aria-labels, colorblind room status, pink discipline). `docs/architecture.html`: add `lib-channels` if the map tracks lib modules (optional).
- [ ] **Step 3:** Commit: `git commit -m "docs: DS tokenization + a11y pass"`

---

## Self-Review notes
- **Spec coverage:** OTA tokens → T1; A1 → T2; A2 → T3; A3 → T4; V1 → T5; docs → T6. Arbitrary-size purge intentionally descoped (low value/high churn); inbox `top-[73px]` lives in the mobile-calendar-inbox plan.
- **Type consistency:** `channelMeta(raw) → {key,label,color}` defined T1, consumed in stats + bookings.
- **Risk:** all edits are presentational/localized; full suite gate in T6. Pink-usage (T5) is variant-only, no behavior change.
- **Verify-at-exec:** ds-tokens.css color convention (HSL triplet vs hex); exact rooms view-toggle lines; the home room-status markup; which muted-foreground/NN are text vs decorative.
