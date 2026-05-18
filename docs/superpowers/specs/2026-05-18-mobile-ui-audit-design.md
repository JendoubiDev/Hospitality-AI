# Mobile UI Audit — Design Spec

**Date:** 2026-05-18
**Owner:** Giuseppe
**Status:** Approved, ready for implementation plan

## Goal

Produce a single prioritized written report of mobile UI bugs, inconsistencies, and accessibility issues across Bedly's three surfaces (Manager, Guest+Check-in, Marketing+Signup) at 390px viewport. The report drives a subsequent batched fix phase. No code edits are performed during the audit.

## Non-goals

- Refactoring architecture
- Backend / API review
- SEO audit
- Test coverage analysis
- Email template rendering
- Password reset flow, demo sandbox admin tool, Stripe billing portal (external)

## Severity rubric

The rubric is normative — every finding must map to exactly one severity. When uncertain, choose the higher severity.

**Sev1 — Blocker** (must fix before 1 June 2026 public launch)
- Functional bugs: unresponsive clicks, broken navigation, data not persisted, console errors that affect users
- Broken layout: horizontal overflow at 390px, cut content, overlapping elements
- WCAG A blockers preventing use: touch target < 24px, contrast < 3:1 on large text
- Recent regressions (camera, check-in v2, document extraction)

**Sev2 — DS / UX inconsistencies**
- Violations of project DS rules (see CLAUDE.md memory): `h-[XX]`, `w-[XX]`, `p-[XX]`, `rounded-[XX]`, `text-[#XXX]`, `bg-[#XXX]`, `!` as Tailwind modifier on DS classNames
- Custom components where a DS equivalent exists (e.g. raw `<button>` instead of `<Button>`)
- Inconsistent patterns across pages (filters, search bars, empty states, list cards)
- WCAG AA non-blockers (contrast 4.5:1, missing labels, focus-visible)

**Sev3 — Polish**
- Micro inconsistencies: 2-4px padding diff between similar pages, non-DS font weights, missing transitions
- Rare edge cases (device rotation, very long content)
- Non-broken UX improvement suggestions

## Audit dimensions

Each dimension has exactly one executor. No overlapping responsibilities.

**D1 — DS compliance (static code analysis)**
- Executor: 3 parallel `Explore` subagents, one per surface
- Inputs: source tree
- Method: grep for forbidden patterns (`h-\[`, `w-\[`, `p-\[`, `m-\[`, `rounded-\[`, `text-\[#`, `bg-\[#`, `!` modifier), identify custom components where DS equivalent exists, identify files in `src/components/*` missing imports from `src/components/ui/*`
- Output per agent: `file:line` list with violation type

**D2 — Visual consistency + runtime bugs (live)**
- Executor: main session via `claude-in-chrome` MCP at 390px, sequential (single browser session, no parallelism possible)
- Method: navigate each screen in the coverage map, capture screenshot, annotate broken layout, overflow, cut content, dead clicks, console errors, stale state. Compare similar pages for pattern divergence.
- Output: per-screen notes + screenshots saved under `docs/audits/2026-05-18-mobile-ui-audit/screens/`

**D3 — Accessibility WCAG 2.2**
- Executor: `accesslint-audit` skill in report mode
- Method: live audit on public URLs (guest booking, marketing) immediately; manager surfaces after demo account login
- Output: native skill output with violation rule + browser hint

**D4 — Performance (lightweight, opportunistic)**
- Executor: same browser session during D2
- Method: only flagged if evidence appears organically (LCP, JS bundle, visible layout shift). Not a dedicated audit pass.

## Coverage map

### Manager dashboard mobile (10 screens + sub-pages)
1. Home (KPI cards, today's activity, room status, tasks)
2. Bookings list → Booking detail → Manual new booking
3. Calendar week + month views → cell click (booked + empty)
4. Inbox list → Conversation → AI suggested replies
5. Stats (KPI cards, charts, channels, top rooms)
6. Rooms list → Room detail → Edit
7. Extras list + dialog
8. Tasks (overdue / today / upcoming sections)
9. Settings sub-pages: Property, Team, Account
10. Cross-cutting: Bottom tab bar, "More" sheet, Notifications bell, mobile pill search

### Guest + check-in (6 screens)
1. Booking landing page `/[propertySlug]`
2. Booking flow: dates → room → extras → guest info → payment
3. Confirmation screen
4. Digital guest guide `/guide/[bookingId]`
5. AI concierge chat
6. Check-in v2 wizard: de visu (camera), document extraction, multi-guest loop

### Marketing + signup (7 screens)
1. Landing `/` (verify coming-soon redirect status first)
2. `/partners`
3. `/services`
4. Cookie banner + nav + footer (cross-page consistency)
5. `/signup`
6. `/setup` wizard
7. Legal pages: privacy, terms, cookie

**Total:** ~23 screens at 390px viewport.

## Access strategy

- Demo sandbox account created via `/api/demo/create` on `staging.bedly.io`
- Avoids touching pilot host data (Nadia, Andrea, Oscar)
- Same demo session used for D2 and D3 (manager portion)

## Workflow

1. **Setup** — create demo account on staging, verify it loads
2. **Parallel pass** — spawn 3 `Explore` subagents (D1 per surface) + `accesslint-audit` on public URLs (D3 partial)
3. **Live pass** — main session runs D2 sequentially across all 23 screens, then D3 on authed manager screens
4. **Consolidation** — merge findings from all dimensions into single report, classify by severity, deduplicate where the same root cause surfaces in multiple dimensions
5. **Deliver** — report committed to `docs/audits/2026-05-18-mobile-ui-audit.md`, user approves priorities, then writing-plans skill builds the fix plan

## Report format

**Path:** `docs/audits/2026-05-18-mobile-ui-audit.md`

**Structure:**

```
# Mobile UI Audit — 2026-05-18

## Executive Summary
- Total findings: X (Sev1: a, Sev2: b, Sev3: c)
- Recommended fix order
- Most problematic surface
- Estimated fix effort range

## Findings by Severity

### Sev1 — Blocker (X items)
- **[ID]** Short title
  - Surface: Manager / Guest / Marketing
  - Screen: name + viewport (390px)
  - Evidence: file:line OR screenshot path OR console output
  - Why Sev1: rubric criterion
  - Fix proposal: 1-2 sentences (no code, code goes in the plan)
  - Effort: S / M / L

### Sev2 — Inconsistencies (X items)
[same format]

### Sev3 — Polish (X items)
[same format, more compact]

## Findings by Surface
Summary table: count per surface × severity

## Out of scope / Deferred
Items observed but excluded + reasoning
```

**Finding ID convention:** `<Surface><Sev>-<Number>` — Surface is `M` (Manager), `G` (Guest+check-in), `L` (Landing/marketing). E.g. `M1-001` = Manager Sev1 finding 001, `G2-014` = Guest Sev2 finding 014, `L3-007` = Landing Sev3 finding 007.

**Screenshots:** stored under `docs/audits/2026-05-18-mobile-ui-audit/screens/<finding-id>.png`. Only for Sev1 where visual evidence aids triage.

## Success criteria

- Single committed report file
- 100% of coverage-map screens visited (or explicitly marked unreachable with reason)
- Every finding maps to one severity with rubric justification
- Every finding has either a file:line OR a screenshot
- Executive summary is readable in under 10 minutes
- No code changes during audit phase

## What happens next

After the user approves the audit report priorities, the brainstorming output transitions to `writing-plans`, which produces a batched fix plan. Probable batching: one PR for Sev1, one PR for Sev2 DS-compliance, Sev3 at user discretion.
