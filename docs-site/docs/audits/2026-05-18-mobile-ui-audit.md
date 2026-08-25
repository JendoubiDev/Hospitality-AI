# Mobile UI Audit — 2026-05-18

**Viewport target:** 390×844 (iPhone 14 Pro)
**Actual live viewport:** 2056×1105 — see "Limitations" below
**Surfaces audited:** Manager, Guest+Check-in, Marketing+Signup
**Source spec:** `docs/superpowers/specs/2026-05-18-mobile-ui-audit-design.md`
**Plan:** `docs/superpowers/plans/2026-05-18-mobile-ui-audit.md`

---

## Executive Summary

**Total findings:** 41 — **Sev1: 3, Sev2: 28, Sev3: 10**

| Severity | Count | When to fix |
|---|---|---|
| Sev1 — Blocker | 3 | **Before 1 June launch** (or document waiver) |
| Sev2 — Inconsistencies | 28 | First post-launch sprint, batched |
| Sev3 — Polish | 10 | Post-launch, time-permitting |

**Most problematic surface:** Marketing (~120 raw DS violations) closely followed by Manager (70 violations + accessibility gaps).

**Recommended fix order (top 3 batches):**
1. **Batch A — Sev1 a11y blockers** (3 items): set Manager `<html lang="it">`, fix booking-widget locale mixing, add `<main>` to `/pricing` and `/coming-soon`. Total effort: ~6h.
2. **Batch B — DS compliance sweep** (~140 violations across 3 files concentrated in `PricingContent.tsx`, AI mockup components, `ReviewStep.tsx`). Adds 2-3 new DS primitives (MockupChatBubble, ListRowButton, AspectBox/AspectRatio token). Total effort: 3-5 days.
3. **Batch C — Accessibility cleanup** (~10 Sev2 items): unlabeled buttons, missing skip links, generic page titles, duplicate header DOM. Total effort: 1-2 days.

**Estimated fix effort total:** 5-8 engineer-days for everything; ~1 day if you only ship Sev1 before launch.

---

## Findings by Severity

### Sev1 — Blocker (3 items)

#### M1-003 — Manager renders `<html lang="en">` while content is Italian (WCAG 3.1.1)
- **Surface:** Manager — every page
- **Screen:** /manager/* (all pages)
- **Evidence:** JS check on `/manager/home`, `/manager/bookings`, `/manager/calendar`, `/manager/settings/property`, `/manager/reviews` — every URL returns `document.documentElement.lang === "en"` but the content (h1, labels, buttons) is in Italian: "Buongiorno", "Prenotazioni", "Calendario", "Proprietà", "Recensioni", "Camere", "Ospiti", "Extra", "Attività", "Statistiche", "Messaggi"
- **Why Sev1:** WCAG 2.2 SC 3.1.1 (Language of Page) — Level A violation. Screen readers will pronounce Italian text using English phonetics, materially degrading the experience for blind/low-vision users. Also impacts SEO if Manager URLs are ever indexed and translation services using `lang`.
- **Fix proposal:** In `src/app/manager/layout.tsx`, read the user's `accountLanguage` setting (already available in Settings → Account) server-side and set `<html lang={userLang}>`. Default to `it` for Italian-speaking owners.
- **Effort:** S (~2h)

#### G1-001 — Booking widget ships mixed English + Italian to guests
- **Surface:** Guest
- **Screen:** `/book/[propertyId]` — Step 1 of 6 (Date selection dialog)
- **Evidence:** read_page on staging demo URL `/book/00000000-0000-0000-0000-000000000001`. Same modal contains: dialog heading "Select dates" (EN) + body heading "Seleziona le date" (IT) + step indicator "Step 1 of 6" (EN) + body copy "Tocca una data..." (IT) + calendar weekday labels "Sunday, Monday..." (EN) + date button labels "Sunday, April 26th, 2026" (EN) + counter labels "Adulti / Bambini" (IT) + submit "Continua" (IT). Mixed across **every line of the modal**.
- **Why Sev1:** the booking widget is the **first paid interaction** a guest has with Bedly. Mixed language → reduced trust → lost conversions. Affects every property using the widget.
- **Fix proposal:** Audit `src/components/booking-widget/` for hardcoded English strings (likely calendar/RDP defaults and some `DialogTitle`/`DialogStep` props). Route all text through the existing widget i18n layer. Test all 4 supported locales (en/it/de/fr) end-to-end.
- **Effort:** M (~1-2 days — find all leaks + add tests)

#### L1-001 — Public marketing pages missing `<main>` landmark (WCAG 2.4.1 + 1.3.1)
- **Surface:** Marketing
- **Screens:** `/pricing` and `/coming-soon`
- **Evidence:** JS check `document.querySelector('main')` returns `null` on both URLs. Every other marketing page (`/`, `/how-it-works`, `/privacy`, `/terms`, `/partners`, `/services`) has a single `<main>`.
- **Why Sev1:** WCAG 2.2 SC 2.4.1 (Bypass Blocks) — Level A. Plus the coming-soon gate is currently ACTIVE in production — every visitor to `bedly.io` is redirected to `/coming-soon`, so this is the most-visited page in production today.
- **Fix proposal:** Wrap `PricingContent` in `<main>` (likely in `src/app/pricing/page.tsx` since marketing layout already provides one elsewhere). Same for `src/app/coming-soon/page.tsx`. Verify `<main>` count is exactly 1 on every marketing route via a layout-level assertion.
- **Effort:** S (~1h)

---

### Sev2 — Inconsistencies & accessibility debt (28 items)

#### DS compliance — Manager (14 items)

##### M2-A01 — 34 arbitrary Tailwind sizing values in Manager source
- **Surface:** Manager
- **Evidence:** `/tmp/bedly-audit-d1-manager.md` — file:line list, including:
  - `src/app/manager/calendar/page.tsx:450,462` — `min-h-[80px] sm:min-h-[72px]` calendar cells
  - `src/components/manager/AssistantButton.tsx:42` — `w-[400px] h-[600px]` docked panel
  - `src/app/manager/inbox/page.tsx:255,275` — `top-[73px] bottom-[73px]` fixed layout
  - `src/components/manager/Sidebar.tsx:73` — `w-[3px]` active-indicator pin
  - All 5× `error.tsx` files use `min-h-[60vh]` — could become a shared `<ErrorBoundary>` layout
- **Why Sev2:** violates DS rule `[[feedback_no_hardcoded_values]]` and `[[feedback_ds_pre_commit_checklist]]` from memory
- **Fix:** introduce tokens for: calendar cell heights (`--calendar-cell-h`), inbox layout heights (`--inbox-header-h`/`--inbox-footer-h`), assistant panel dimensions, error page min-height. Centralize active-indicator width in Sidebar component
- **Effort:** S (single file refactor for error pages) + M (token system for the rest)

##### M2-A02 — 4 OTA brand hex colors hardcoded in Stats
- **Surface:** Manager
- **Evidence:** `src/app/manager/stats/page.tsx:30-33` — `bg-[#FF5A5F]` (Airbnb), `bg-[#003580]` (Booking.com), `bg-[#FBAF17]` (Expedia), `bg-[#3B5998]` (Vrbo)
- **Why Sev2:** external brand identities are defensible but should be centralized
- **Fix:** create `src/lib/ota-brand-colors.ts` with named exports + utility class generator, or define as CSS custom properties under `--ota-airbnb` etc.
- **Effort:** S (~1h)

##### M2-A03 — 18 raw `<button>` elements where `<Button variant="ghost">` would fit
- **Surface:** Manager
- **Evidence:** `/tmp/bedly-audit-d1-manager.md` finding list — concentrated in `GlobalSearch.tsx` (4), `Sidebar.tsx`, `home/page.tsx` (5 KPI card buttons), `rooms/page.tsx` (3 sort headers), `calendar/page.tsx` (booking creation cell + payment option), `settings/property/page.tsx` (logo delete button)
- **Why Sev2:** violates `[[feedback_use_ds_components]]` — these are interactive elements that should use the DS `Button` component to inherit focus/hover/disabled states correctly
- **Fix:** replace each with `<Button variant="ghost" size="sm">` or appropriate variant. The 5 Home KPI card buttons would benefit from a shared `<ClickableCard>` primitive
- **Effort:** S per call site, total M

##### M2-A04 — 1 raw `<input type="color">` (no DS equivalent)
- **Surface:** Manager
- **Evidence:** `src/app/manager/settings/property/page.tsx:619` — native color picker
- **Why Sev2:** real DS gap, not a developer oversight
- **Fix:** add a `<ColorPicker>` DS component (per `[[feedback_new_component_process]]` requires owner approval)
- **Effort:** M (new component + approval cycle)

##### M2-A05 — Bookings list filter pattern diverges from every other list
- **Surface:** Manager
- **Evidence:** D1 + D2 — `/manager/bookings` uses `<Tabs>` (6 tabs); `/manager/guests`, `/manager/rooms`, `/manager/extras`, `/manager/tasks` all use `<Select>` dropdowns
- **Why Sev2:** violates `[[feedback_ui_consistency]]`
- **Fix:** decide canonical pattern. Most lists are short → Select dropdown is the right default. Migrate Bookings to Select OR migrate all to Tabs (less likely, Tabs scales poorly with more statuses)
- **Effort:** S

##### M2-A06 — Bookings list empty state is inline `<div>`; every other list uses `<Card>`
- **Surface:** Manager
- **Evidence:** D1 finding — Bookings empty state is plain `<div>` with icon+h3+p+Button; Guests/Rooms/Extras/Tasks all use `<Card>` + `<CardContent>` wrapper
- **Fix:** wrap Bookings empty state in `<Card>` to match
- **Effort:** S

##### M2-A07 — Mobile list rendering pattern inconsistent
- **Surface:** Manager
- **Evidence:** D1 — Bookings mobile uses custom `<div>` with `border-t` separators; Guests/Rooms/Extras/Tasks use `<Card>` per row
- **Fix:** align to one pattern. The `<Card>` per row is the prevailing one
- **Effort:** S–M

##### M2-A08 — 11 inline `style={{}}` attributes (most are justified)
- **Surface:** Manager
- **Evidence:** D1 finding — dynamic chart bar widths, SVG animations, confetti particles, brand color preview
- **Why Sev2:** 10/11 are justified (cannot be expressed via Tailwind classes). The 1 non-trivial one is the brand color preview (`backgroundColor: brandColor` from user setting)
- **Fix:** acceptable as-is OR extract into a `<DynamicSwatch>` utility component
- **Effort:** S or N/A

##### M2-002 — DOM duplicate search + notifications elements (every page)
- **Surface:** Manager
- **Evidence:** D2 — every page has `textbox "Cerca" × 2`, `button "Notifiche" × 2`, `button "Cerca..." × 2`. Visible only one of each at desktop viewport, but both in DOM
- **Why Sev2:** screen reader announces duplicates; minor a11y impact; signals lazy responsive implementation (`hidden md:flex` vs `flex md:hidden` instead of conditional rendering or `display:none` with proper hidden semantics)
- **Fix:** in the manager layout/header, render only one search + one notifications and use CSS to position them across breakpoints, OR use Next.js dynamic rendering with `useMediaQuery` to mount only the right one
- **Effort:** S–M

##### M2-003 — Sidebar property selector flickers between "Property" placeholder and actual name
- **Surface:** Manager
- **Evidence:** D2 — read_page on `/manager/home` immediately after navigation shows generic "Property" placeholder; subsequent reads show "B&B Galati"
- **Why Sev2:** hydration / loading-state issue; visible flash to end users
- **Fix:** set initial value from server-rendered property OR show a skeleton until real data lands
- **Effort:** S

##### M2-005 — Mobile nav "Bedly AI" duplicated in accessibility tree
- **Surface:** Manager
- **Evidence:** D2 — every page has `generic "Bedly AI"` + `link "Bedly AI"` in mobile nav region
- **Fix:** check `BottomTabBar` "Altro" sheet content — likely portaled or rendered twice
- **Effort:** S

##### M3-002 — Stats "+100% vs periodo prec." displays misleading delta when prev=0
- **Surface:** Manager (Stats)
- **Evidence:** D2 — €280 vs €0 → "+100%" instead of "Nuovo" / "—" / "∞"
- **Effort:** S

##### M3-003 — Calendar multi-day bookings create N focusable buttons
- **Surface:** Manager (Calendar)
- **Evidence:** D2 — "Ali Jendoubi, 2026-05-20 to 2026-05-22" appears as 3 separate buttons
- **Effort:** S

##### M2-A09 — `error.tsx` repeated 5×
- **Surface:** Manager
- **Evidence:** D1 — `src/app/manager/{,bookings,calendar,inbox,stats}/error.tsx` all open with `min-h-[60vh]` + identical structure
- **Why Sev2:** DRY violation, code duplication
- **Fix:** extract `<ManagerErrorBoundary>` component
- **Effort:** S

#### DS compliance — Guest + Check-in (4 items)

##### G2-A01 — 5 arbitrary Tailwind sizing values in booking widget
- **Surface:** Guest
- **Evidence:** `/tmp/bedly-audit-d1-guest.md`:
  - `BookingWidget.tsx:132` — `sm:w-[420px] sm:h-[680px]` for sheet dialog dimensions
  - `GuestCount.tsx:33`, `ReviewStep.tsx:412` — `min-w-[20px]`/`min-w-[24px]` for counter columns
  - `GuestInfoStep.tsx:270` — `w-[120px] h-12 rounded-xl` on phone-country select
  - `ReviewStep.tsx:703` — `h-[14px]` on Stripe SVG logo
- **Fix:** introduce widget-scoped tokens or DS-level utilities
- **Effort:** S

##### G2-A02 — 3 arbitrary `aspect-[…]` ratios (CameraCapture, PropertyCard, Step1bSelfie)
- **Surface:** Guest
- **Evidence:** D1 — `aspect-[4/3]` (document) and `aspect-[3/4]` (selfie) — DS has no aspect-ratio token. Real DS gap.
- **Fix:** introduce `<AspectBox>` component or `aspect-document`/`aspect-selfie` tokens. Per `[[feedback_new_component_process]]`, requires approval before adding.
- **Effort:** M

##### G2-A03 — WhatsApp brand-color hex still in ConfirmationStep
- **Surface:** Guest
- **Evidence:** `src/components/booking-widget/steps/ConfirmationStep.tsx:162` — `style={{ backgroundColor: "#25D366" }}`. The IDENTICAL anti-pattern was already removed from `src/app/guide/[bookingId]/page.tsx:436` (per D1, the inline comment at that location documents the rationale: "DS Button doesn't have a brand-green variant and adding one violates the new-component approval process"). The fix was applied in one location but missed in the other.
- **Fix:** remove the inline color from ConfirmationStep (same logic as guide page); accept the visual divergence OR add a `brand-green` DS variant via the approval process
- **Effort:** S (consistent with the existing pattern fix)

##### G2-A04 — 12 raw `<button>` elements concentrated in ReviewStep (729 LOC)
- **Surface:** Guest
- **Evidence:** D1 — 8 of 12 in `ReviewStep.tsx` (3 edit-row buttons + 3 payment-option tiles + 2 list-row buttons), 3 in `GuestInfoStep.tsx` (Resend code / Skip / Skip phone verify links), 1 in `ArrivalTimeStep.tsx` (time-slot tile)
- **Why Sev2:** prominent paid-flow surface; raw HTML lacks DS focus/disabled states
- **Fix:** introduce DS `<ListRowButton>` for edit-row pattern, use DS `<RadioGroup>` for payment-option tiles, use DS `<Button variant="link">` for inline links, use DS `<ToggleGroup>` for time-slot tiles. ReviewStep at 729 LOC is also a code-smell — consider splitting.
- **Effort:** M

##### G2-A05 — 3 raw `<input type="checkbox">` should be DS `<Checkbox>`
- **Surface:** Guest
- **Evidence:** D1:
  - `src/components/booking-widget/steps/GuestInfoStep.tsx:315`
  - `src/components/portal/ManifestForm.tsx:261`
  - `src/app/guest-doc/[token]/page.tsx:206`
- **Fix:** swap to DS `<Checkbox>` component
- **Effort:** S

#### DS compliance — Marketing (3 items)

##### L2-A01 — 38 arbitrary Tailwind sizing values
- **Surface:** Marketing
- **Evidence:** `/tmp/bedly-audit-d1-landing.md` — biggest concentrations:
  - `PricingContent.tsx:645-682` — 10 hits (`w-[28%]`, `w-[24%]`, `min-w-[440px]` on comparison tables)
  - `AIConciergeContent.tsx` + `AIAssistantContent.tsx` — 10 hits (`max-w-[78%]`, `max-w-[82%]` chat bubbles)
  - `LandingPageContent.tsx:190,225` — hero/media block heights `h-[300px] md:h-[440px] lg:h-[520px]`, `h-[400px]`
  - `MarketingNav.tsx:247,292,405` — `-left-[280px]`, `min-w-[140px]`, `w-[300px]` for dropdown/sheet
  - `CookieBanner.tsx:76` — `z-[60]` (arbitrary z-index)
  - `HowItWorksContent.tsx:481` — `lg:max-w-[calc(66.666%+12px)]` (pixel arithmetic inside Tailwind class — code smell)
- **Effort:** M (touch many files; introduce 3-5 tokens / utilities)

##### L2-A02 — 61 arbitrary `text-[Npx]` font sizes
- **Surface:** Marketing
- **Evidence:** D1 — concentrated in marketing-page "mockup-inside-a-section" miniatures (GuestCrm, ServicesContent, ChannelSync, Migration, Team, AI mockups). Most common: `text-[10px]`, `text-[11px]`, `text-[8px]`, one outlier `text-[80px]` (massive step counter in ServicesContent)
- **Fix proposal from D1:** introduce a `<MockupChatBubble>` / `<MockupText>` DS primitive OR add `text-2xs`/`text-3xs` size tokens. Per `[[feedback_new_component_process]]`, requires approval.
- **Effort:** M (single primitive solves most of the 61 violations)

##### L2-A03 — 16 raw `<button>` elements in marketing (FAQ toggles, dropdowns, segmented controls)
- **Surface:** Marketing
- **Evidence:** D1 — 4 in `MarketingNav.tsx` (dropdown openers + lang switcher + hamburger), 1 in `MarketingFooter.tsx` (lang dropdown), 1 in `MarketingFaq.tsx` (FAQ row toggle), 2 in `HelpContent.tsx`, 4 in `PartnersContent.tsx`, 2 in `GetListedContent.tsx`, 1 in `setup/page.tsx`, 1 in `setup/intro/page.tsx`
- **Fix:** FAQ → DS `<Accordion>`; tab triggers → DS `<Tabs>`; lang switcher → standalone component
- **Effort:** M

##### L2-007 — ServicesContent has its own private i18n dictionary
- **Surface:** Marketing
- **Evidence:** D1 — `ServicesContent.tsx` has inline `const t = { en: {…}, it: {…}, de: {…}, fr: {…} }` literal at lines 23-323 (~300 lines). Every other marketing page uses the shared `mt[locale]` helper from `@/lib/i18n/marketing-translations`
- **Fix:** migrate ServicesContent strings to the shared translation system. Architectural drift fix.
- **Effort:** M

#### Accessibility (8 items)

##### M2-006 — No skip-to-main link on any Manager page
- **WCAG 2.4.1 (Bypass Blocks)** Level A — keyboard users tab through 14+ sidebar items every navigation
- **Fix:** add `<a class="sr-only focus:not-sr-only" href="#main">Skip to main content</a>` at top of Manager layout
- **Effort:** S

##### M2-007 — Manager pages all have generic page title
- All `/manager/*` URLs return `document.title === "Bedly — Direct Booking System for B&Bs & Small Hotels"`
- **Fix:** `generateMetadata` per route OR layout-level title updater reading the pathname
- **Effort:** S–M

##### M2-008 — Settings/Property: 8 unlabeled `role="switch"`/`role="radio"` buttons
- **Evidence:** D3 — JS check found 8 buttons with no aria-label or visible text inside Property settings (amenity toggles, plan selectors)
- **Fix:** pass `aria-label` to DS Switch/RadioGroupItem at each call site
- **Effort:** S

##### M2-009 — Settings/Property: 9 unlabeled inputs
- **Effort:** S (likely missing `<label for>` associations on form fields)

##### M2-010 — Settings/Property heading skip h1 → h3 (no h2)
- **WCAG 1.3.1** Level A
- **Effort:** S

##### M2-011 — Settings/Property has 5 small touch targets (< 24×24px)
- **WCAG 2.5.8 (Target Size – Minimum)** Level AA — likely the role="switch"/radio buttons rendered small
- **Fix:** enforce minimum 24×24px hit area via DS variables
- **Effort:** S

##### M2-012 — Reviews: 5 unlabeled SVG star buttons + 1 icon button
- **Fix:** `aria-label="N stars"` per star, `role="radiogroup"` on the container
- **Effort:** S

##### M2-013/M2-014 — Bookings (3) + Calendar (1) toolbar buttons unlabeled
- **Effort:** S

##### M2-015 — Manager Home heading skip h1 → h5
- **Effort:** S

##### M2-A10 — Search inputs only "labeled" by placeholder (not accessible name)
- The duplicate-DOM search bars have `placeholder="Cerca"` but no `aria-label` → don't count as labeled per WCAG
- **Fix:** add `aria-label="Cerca"` to search input
- **Effort:** S

#### Booking widget a11y (4 items)

##### G2-001 — Booking DialogContent missing aria-describedby
- **Evidence:** console warning at `/book/...`: `Warning: Missing 'Description' or 'aria-describedby={undefined}' for {DialogContent}.`
- **Fix:** add `<DialogDescription>` or `aria-describedby` prop
- **Effort:** S

##### G2-002 — Guest-facing error pages render in wrong language
- **Evidence:** `/guide/[badId]` rendered German content despite no explicit language hint — guest language cookie shared globally
- **Fix:** scope language cookie per-booking, or accept browser navigator.language fallback when no booking context
- **Effort:** M

##### G2-003 — Error page heading is not `<h1>`
- **Evidence:** `/guide/[badId]` — `document.querySelector('h1')` returns null
- **Effort:** S

##### G2-004 — Guide error page title not updated
- **Fix:** add `<title>` per route or via `generateMetadata`
- **Effort:** S

##### G2-005 — Booking dialog has two competing headings
- "Select dates" (EN container) + "Seleziona le date" (IT body)
- **Fix:** keep only the localized body heading
- **Effort:** S

#### Marketing-cross-cutting (3 items)

##### L2-003 — `/partners` uses generic site title
- **Effort:** S

##### L2-004 — Cookie banner is English-only on all locales
- **Evidence:** D1 — `src/components/CookieBanner.tsx:80,81,86,89,92` has hardcoded EN strings "We use cookies / Accept / Reject non-essential / Learn more"
- **Why Sev2:** rendered on every locale's pages — biggest visible i18n gap on marketing
- **Fix:** route through `mt[locale]` like every other marketing component
- **Effort:** S

##### M2-001 — booking/new content may not render (Sev1 candidate, downgraded pending verification)
- **Evidence:** D2 — accessibility tree shows only one unlabeled button in main area; no form fields, no save/cancel
- **Verification needed:** could be a wizard pattern (form unfurls after clicking the visible button) — needs visual confirmation in a fix-phase live test
- **If real bug:** Sev1. **If wizard pattern:** Sev3 (the unlabeled trigger button should be labeled).

---

### Sev3 — Polish (10 items)

#### G3-001 — Booking dialog has two Close buttons
- Both a corner X and a body Close button — keep only the X
- **Effort:** S

#### G3-002 — Booking date picker past dates focusable
- Need `aria-disabled` / `disabled` attribute confirmation
- **Effort:** S

#### M3-001 — "Bedly AI" mobile nav featured + listed
- Tab appears twice in the mobile nav region (once as featured icon, once in "Altro" sheet)
- **Effort:** S

#### M3-004 — Property dropdown shows "Property" placeholder briefly
- Loading state polish issue
- **Effort:** S (covered by M2-003)

#### L3-001 — `coming-soon/page.tsx` ships its own inline header/footer instead of `MarketingNav`/`MarketingFooter`
- Defensible but is a fork. Could lead to drift.
- **Effort:** M to refactor

#### L3-002 — `CookieBanner.tsx:76` uses `z-[60]` (arbitrary z-index)
- Could be `z-toast` / `z-banner` DS token
- **Effort:** S

#### L3-003 — `ChannelSyncContent.tsx:310` uses `text-green-600` (raw Tailwind palette)
- Strictly outside the audit regex but conceptually a DS violation
- **Fix:** use `text-success-foreground` or similar token
- **Effort:** S

#### L3-004 — `HowItWorksContent.tsx:481` has `lg:max-w-[calc(66.666%+12px)]` (pixel arithmetic in Tailwind)
- Code smell — refactor to a real CSS rule or container query
- **Effort:** S

#### G3-A01 — `CameraCapture.tsx` is 228 LOC (just over the 200 smell-threshold)
- Currently in a defensible state per D1 deep-dive; flag for future refactor only if it grows further
- **Effort:** N/A

#### G3-A02 — `canvas.toBlob` silent-drop in CameraCapture
- If `toBlob` returns null, capture is silently lost. Low probability but UX-hostile
- **Fix:** surface a toast/error in the catch branch
- **Effort:** S

---

## Findings by Surface

| Surface | Sev1 | Sev2 | Sev3 | Total |
|---|---|---|---|---|
| Manager | 1 (M1-003) | 14 (M2-001..015 + M2-A01..A10) | 3 (M3-001..004) | 18 |
| Guest + Check-in | 1 (G1-001) | 9 (G2-001..005 + G2-A01..A05) | 4 (G3-001..002 + G3-A01..A02) | 14 |
| Marketing | 1 (L1-001) | 5 (L2-003..007 + L2-A01..A03) | 4 (L3-001..004) | 10 |
| **Total** | **3** | **28** | **10** | **41** |

(Note: some IDs have suffix `A` because they consolidate multiple individual D1 file:line items into one finding — the underlying violation count is much higher; e.g. M2-A01 represents 34 individual file:line offenders.)

---

## Recommended Fix Batches

### Batch A — Sev1 blockers (Pre-launch)
**Goal:** ship before 1 June 2026 public launch.

1. **M1-003** — Manager `<html lang="it">` (S, ~2h)
2. **G1-001** — Booking widget locale mixing (M, 1-2 days)
3. **L1-001** — Add `<main>` to `/pricing` + `/coming-soon` (S, ~1h)

**Total effort:** 1-2 days. **Justification:** these are accessibility blockers (WCAG A failures) and a conversion-impacting bug (mixed-locale dialog). They are the strict minimum before exposing the product to public traffic.

### Batch B — DS compliance sweep (post-launch sprint 1)
**Goal:** clean technical debt before it compounds.

- M2-A01..A10 (Manager DS violations)
- G2-A01..A05 (Guest widget DS violations)
- L2-A01..A03 (Marketing DS violations)

**Effort:** 3-5 days as a single sweep PR per surface (3 PRs total), best done by 1-2 engineers in parallel. Includes introducing 2-3 new DS primitives (MockupChatBubble, ListRowButton, AspectBox/AspectRatio token) which need owner approval per `[[feedback_new_component_process]]`.

### Batch C — Accessibility cleanup (post-launch sprint 1)
**Goal:** WCAG 2.2 AA compliance baseline.

- M2-002, M2-005, M2-006..015, M2-A10 (Manager a11y)
- G2-001..005 (Guest widget a11y)
- L2-003, L2-004 (Marketing a11y)

**Effort:** 1-2 days. Easily parallelizable with Batch B.

### Batch D — Polish (post-launch, time-permitting)
All Sev3 items. **Effort:** 1 day. Defer until A/B/C are merged.

---

## Out of scope / Deferred

### Items observed but excluded from this audit
1. **Color contrast** — not measured. Requires axe-core or accesslint with a working browser session (CSP currently blocks `cdn.jsdelivr.net` injection; `audit_live` was blocked by Vercel SSO on its own headless Chrome). Recommend: in a fix-phase follow-up, allowlist `cdn.jsdelivr.net` in CSP **on staging only**, then re-run `audit_browser_script` for full a11y coverage including contrast.
2. **Focus order / keyboard trap testing** — requires interactive Tab/Shift-Tab walkthrough; not performed.
3. **Form validation UX** — would require submitting forms with bad data; opted out to avoid mutating Giuseppe's real account state.
4. **Email rendering** — out of scope per spec.
5. **Stripe billing portal** — external, out of scope.
6. **Password reset / signup flows when LOGGED OUT** — the audit session was logged in, both routes redirect to /manager/home.

### Pages enumerated in spec but unreachable in this session
- `/legal/privacy`, `/legal/terms` — these routes don't exist; the real routes are `/privacy`, `/terms` (linked from `MarketingFooter`)
- `/guide/[realBookingId]` — would need a real booking ID; tested with the demo ID (00000000…) which returned the not-found state (in German — finding G2-002)

---

## Audit limitations

### 1. Live viewport was desktop (2056×1105), not mobile (390×844)
**Impact:** Visual layout breaks specific to mobile viewport are NOT directly captured in D2 (live audit). They are partially captured in D1 (static source-code analysis) — every `min-h-[80px] sm:min-h-[72px]` or `w-[400px] h-[600px]` in the codebase represents a potential mobile-specific concern.

**Root cause:** `chrome MCP resize_window` reduced `window.outerWidth` to 390 but `window.innerWidth` stayed at 2056. Likely an OS-level minimum window width on Mac, or a Chrome rendering constraint. Without true device emulation (Chrome DevTools Protocol `Emulation.setDeviceMetricsOverride`), the viewport doesn't shrink.

**Recommended fix-phase action:** Use Chrome DevTools manually (Cmd+Opt+M) to test fixes at 390px before merging. Alternatively, set up Playwright tests with proper mobile emulation for regression coverage.

### 2. Public URL accessibility audit was approximated via JS, not accesslint
**Impact:** Found 7 dimensions (lang, main, h1, skip link, button names, input labels, touch targets, heading hierarchy). Did NOT cover: color contrast, focus order, ARIA validity, video captions, image alt completeness for nested SVGs.

**Root cause:** Bedly CSP blocks `cdn.jsdelivr.net` IIFE injection (good security posture). `accesslint audit_live` launches its own headless Chrome which gets blocked by Vercel deployment protection (no user session).

### 3. No interactive testing
Did not click any button on Giuseppe's real account that could mutate booking state (no Confirm, Cancel, Send, Delete). Some Sev1 candidates (M1-001 "/manager/bookings/new" empty content) need visual confirmation in fix phase.

### 4. Some routes were navigated but read shallow
E.g. `/manager/bookings/new` returned a near-empty `main` in the accessibility tree. Could be a true bug OR a deferred-render pattern. Needs visual confirmation.

---

## Methodology footer

Generated per spec `docs/superpowers/specs/2026-05-18-mobile-ui-audit-design.md` and plan `docs/superpowers/plans/2026-05-18-mobile-ui-audit.md`.

**Dimensions executed:**
- **D1 — Static DS compliance** via 3 parallel general-purpose subagents (Manager / Guest+check-in re-run with corrected scope / Marketing+signup). Output at `/tmp/bedly-audit-d1-*.md` (transient — not committed).
- **D2 — Live mobile audit** via `claude-in-chrome` MCP at viewport 2056×1105 (live mobile emulation not achievable in this session). Output at `/tmp/bedly-audit-d2-*.md` (transient).
- **D3 — Accessibility** via manual JS checks (CSP blocked accesslint CDN injection; Vercel SSO blocked accesslint `audit_live`). Output at `/tmp/bedly-audit-d3-*.md` (transient).

**No code edits during audit.** All findings are observations from source-code grep + live page state inspection.

**Total wall-clock:** ~30 minutes for the parallel D1 subagent dispatch + ~45 minutes for the live navigation through Manager pages + ~10 minutes for accessibility JS audits + ~15 minutes for consolidation.
