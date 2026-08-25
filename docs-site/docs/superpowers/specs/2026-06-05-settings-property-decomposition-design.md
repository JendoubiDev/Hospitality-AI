# Spec — Decompose the Property Settings monolith

**Date:** 2026-06-05
**Origin:** Manager-dashboard UX/maintainability review. `src/app/manager/settings/property/page.tsx` is ~1628 lines with ~61 `useState` variables and no sub-components — every field is inline. It already has 7 logical sections (general, branding, operations, checkin, guest, marketing, tax), an IntersectionObserver section-highlighter, and a `StickySaveBar` driven by `useDirtyForm`. This is where the recent compliance/access-code bugs clustered; the size is a real correctness + velocity risk.

## Decision

Refactor in place (no behavior change) into **one section-component per logical block**, behind the existing section nav, with a single shared form state owned by the page. Pure structural decomposition — same fields, same single batched save, same dirty-tracking and StickySaveBar.

## Architecture

Keep the page as the **state + save owner** (so the existing single-POST save and `useDirtyForm` snapshot keep working as one unit). Extract each section's JSX + its handlers into a focused component that receives the relevant slice of state via props.

### New components (under `src/components/manager/settings/property/`)
- `GeneralSection.tsx` — name, address, description, language.
- `BrandingSection.tsx` — logo, brand color, tagline.
- `OperationsSection.tsx` — check-in/out times, house rules, booking window, payment/cancellation policy.
- `CheckinSection.tsx` — checkin_type, AccessCodesSection (already its own component), check-in instructions/photos, Alloggiati Web creds + ws_key + "Verifica connessione", ROS 1000 export note.
- `GuestSection.tsx` — guest guide, wifi, local tips, host phone, emergency contact.
- `MarketingSection.tsx` — marketing consent, etc.
- `TaxSection.tsx` — VAT rate, VAT number, fiscal fields.

Each receives a typed props bag: its field values + their setters (or a single `form`/`update(patch)` pair — see below).

### State shape
Two acceptable approaches; pick whichever is the smaller diff at execution:
1. **Keep individual useState** but pass them grouped per section as props (minimal churn, lowest risk). OR
2. **Consolidate into a single `form` object + `update(field, value)`** reducer-style, then pass `form`/`update` slices to sections (cleaner, bigger diff). 

**Default: approach 1** (group existing state per section, pass as props) — it's behavior-preserving and low-risk; only consolidate to a `form` object if it materially simplifies the dirty snapshot.

The page keeps: the section nav, the IntersectionObserver wiring (each section gets a `ref`/`id`), the save handler, `useDirtyForm`, and `StickySaveBar`.

## Scope
- In: extracting the 7 sections into components; the page wires state + save + nav. No field added/removed; no endpoint change; no copy change.
- Out: redesigning the settings UX, adding field-level validation, changing the save API, touching other settings sub-pages (account/team/billing).

## Risk controls (it's a big refactor)
- Behavior-preserving: after the refactor the save payload, dirty-detection, and section-scroll must be identical.
- Do it section-by-section (one component per task), running typecheck + the app after each, so a regression is isolated to one section.
- The existing `AccessCodesSection` stays as-is (already extracted) — `CheckinSection` composes it.

## Testing
- Primarily typecheck + manual parity (the page has limited unit tests today). Where feasible, add a light render test per section component (mounts with given props, renders its fields).
- A save-path smoke test: dirty a field in each section → StickySaveBar appears → save sends the same payload shape as before (snapshot the payload in a test if a seam exists).

## Files
- Create: 7 section components under `src/components/manager/settings/property/`.
- Modify: `src/app/manager/settings/property/page.tsx` (becomes a slim orchestrator: state + nav + save + sections), `CLAUDE.md`.

## Out of scope
- UX redesign of settings.
- Migrating to a form library (React Hook Form/Zod) — possible later, not here.
- Other settings sub-pages.
