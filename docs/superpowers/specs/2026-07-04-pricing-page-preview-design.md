# Spec — Pricing page preview (base + per-unit revenue model)

**Date:** 2026-07-04
**Origin:** A **preview** of the new revenue model (spec `2026-07-01-revenue-model-design.md`) on the marketing pricing surface, to validate the model visually BEFORE the billing engine (Stripe quantity-based subscription) is built. `computePrice` already landed on main (PR #447).

## Decisions (from brainstorming)
- **Sequencing:** preview NOW, not live. Live `/pricing` still reflects the old flat billing (€49/€149) that Stripe still charges. Publishing the new model publicly before billing honors it = broken promise → build a **separate preview route**; live `/pricing` untouched.
- **Price presentation:** interactive **estimator as hero** — the Pro price is variable, so the visitor computes theirs.
- **Scope:** focused — new 3-tier cards + estimator + simplified comparison + corrected FAQ. Not a full 4-locale marketing rewrite (premature before go-live).

## Architecture
- **Route** `src/app/pricing-preview/page.tsx` + `layout.tsx` with `robots: { index: false }` (not indexed). Renders `<PricingPreview locale="en" />`. Live `/pricing` + `PricingContent.tsx` untouched.
- **`src/components/marketing/PricingPreview.tsx`** — self-contained (inline per-locale copy, mirroring `PricingContent`). Sections:
  1. Preview banner ("Anteprima — nuovo modello, non ancora attivo").
  2. Hero + 3 cards: Free / Bedly Pro / Enterprise (old Business folds into Pro).
     - Free €0 · "1 unit, ~15 bookings/mo".
     - Pro **"from €27/mo"** · "€19 base + €10/extra property + €8/unit" · "Everything included" · CTA "Calculate your price" (scroll to estimator) + "Start free".
     - Enterprise "Custom" · "5+ properties or 30+ units" · "Everything + dedicated support".
  3. `<PriceEstimator />`.
  4. Simplified comparison (Free/Pro/Enterprise, ~5 rows).
  5. Short corrected FAQ.
- **`src/components/marketing/PriceEstimator.tsx`** — app-level composition (NOT `src/components/ui/*`).
  - Steppers: Properties (1–5), Units (1–30).
  - Live `computePrice({properties,units})` → monthly total + breakdown + monthly⇄annual toggle (annual ×10, "~17% off").
  - Above ceiling → "Contact us for Enterprise".
  - CHF note. Props `{ labels }`, pure local state.

## i18n
Inline per-locale copy in the two components (mirrors `PricingContent`) — no new global keys needed for a preview.

## DS / boundaries
No edits to `src/components/ui/*`. One pink primary per card.

## Out of scope (later)
Stripe quantity subscription + `computePrice` billing wiring · grandfathering · swapping live `/pricing` · full 4-locale table polish.

## Testing
`tsc`, lint, + a `PriceEstimator` render/interaction test asserting a worked-example price.
