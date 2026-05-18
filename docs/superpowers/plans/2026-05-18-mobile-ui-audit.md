# Mobile UI Audit — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Execute the audit defined in `docs/superpowers/specs/2026-05-18-mobile-ui-audit-design.md` and deliver a single committed report at `docs/audits/2026-05-18-mobile-ui-audit.md` with all findings classified by severity (Sev1/Sev2/Sev3).

**Architecture:** Hybrid parallel/sequential workflow. Static code analysis (D1) runs as 3 parallel `Explore` subagents — one per surface. Live mobile audit (D2) runs sequentially in the main session via `claude-in-chrome` MCP at 390px (single browser session, no parallelism possible). Accessibility audit (D3) uses `accesslint-audit` skill, parallel on public URLs then on authed Manager. Findings consolidated into one prioritized report.

**Tech Stack:** Next.js 14 + Tailwind + DS components (`src/components/ui/*`), Supabase, staging.bedly.io. Tooling: `claude-in-chrome` MCP, `accesslint-audit` skill, `Explore` subagents, ripgrep.

**Out of scope:** Code edits. This plan produces a report only. The fix phase is a separate plan generated after the user approves audit priorities.

---

## File Structure

**Created during execution:**
- `docs/audits/2026-05-18-mobile-ui-audit.md` — the final report (only artifact)
- `docs/audits/2026-05-18-mobile-ui-audit/screens/*.png` — screenshots for Sev1 findings where visual evidence helps triage
- `/tmp/bedly-audit-d1-manager.md` — interim subagent output (Task 2)
- `/tmp/bedly-audit-d1-guest.md` — interim subagent output (Task 3)
- `/tmp/bedly-audit-d1-landing.md` — interim subagent output (Task 4)
- `/tmp/bedly-audit-d3-public.md` — interim accesslint output (Task 5)
- `/tmp/bedly-audit-d2-manager.md` — live audit notes (Task 6)
- `/tmp/bedly-audit-d2-guest.md` — live audit notes (Task 7)
- `/tmp/bedly-audit-d2-landing.md` — live audit notes (Task 8)
- `/tmp/bedly-audit-d3-manager.md` — interim accesslint output (Task 9)

**Modified:** none.

---

## Tooling prerequisites

Several tools are deferred and must be loaded via `ToolSearch` before use:

- **claude-in-chrome MCP** (for D2 live audit): load the whole toolkit in one call — `ToolSearch({ query: "claude-in-chrome", max_results: 30 })`. Loads `tabs_context_mcp`, `tabs_create_mcp`, `navigate`, `resize_window`, `read_page`, `find`, `form_input`, `read_console_messages`, `gif_creator`, `javascript_tool`, etc.
- **accesslint MCP** (for D3): `ToolSearch({ query: "accesslint", max_results: 10 })`. Loads `audit_live`, `audit_browser_collect`, `audit_browser_script`, `audit_html`, `audit_diff`, `explain_rule`, `list_rules`.

Load these once at the start of the relevant task — do not re-load per step.

---

## Task 1: Setup demo account on staging

**Files:**
- Create: `/tmp/bedly-audit-creds.txt` (gitignored location, demo credentials only)

- [ ] **Step 1: Open staging in Chrome**

Load chrome tools first: `ToolSearch({ query: "claude-in-chrome", max_results: 30 })`.
Then check existing tabs: `mcp__claude-in-chrome__tabs_context_mcp()`.
Open a new tab to staging signup: `mcp__claude-in-chrome__tabs_create_mcp({ url: "https://staging.bedly.io/signup" })`.

- [ ] **Step 2: Resize browser to mobile viewport**

`mcp__claude-in-chrome__resize_window({ width: 390, height: 844 })` — iPhone 14 Pro viewport. This is the canonical audit viewport.

- [ ] **Step 3: Sign up as a fresh user**

Use form_input or javascript_tool to complete signup with:
- Email: `audit-2026-05-18+<random>@bedly.io`
- Password: a strong random password
- Accept terms checkbox

Save the credentials to `/tmp/bedly-audit-creds.txt` (this file is ephemeral, not committed). Format:
```
email: audit-2026-05-18+xxxx@bedly.io
password: <password>
```

- [ ] **Step 4: Trigger demo sandbox creation**

After signup, navigate to (or check landing of) the demo-create flow. The endpoint is `/api/demo/create`. Confirm via `read_page` that demo data (property "Casa Galati"-style, rooms, sample bookings) is visible in the Manager Home.

- [ ] **Step 5: Verify Manager loads at 390px**

`mcp__claude-in-chrome__navigate({ url: "https://staging.bedly.io/manager" })` then `read_page` to confirm dashboard renders with bottom tab bar visible. Capture one baseline screenshot via `gif_creator` or javascript-driven screenshot to `docs/audits/2026-05-18-mobile-ui-audit/screens/baseline-manager-home.png`.

- [ ] **Step 6: Checkpoint — no commit yet**

No git changes yet (creds file is in /tmp, screenshots dir will be filled across later tasks and committed at the end).

---

## Task 2: D1 static — Manager DS compliance (parallel)

**Files:**
- Create: `/tmp/bedly-audit-d1-manager.md`

- [ ] **Step 1: Dispatch Explore subagent**

Use `Agent` tool with `subagent_type: "Explore"` and breadth `"very thorough"`. Prompt:

```
Audit Bedly Manager dashboard mobile source for Design System compliance violations.

Scope (files to search):
- src/app/manager/**/*.tsx
- src/components/manager/**/*.tsx
- src/components/manager-*.tsx (any at src/components/ root with manager prefix)

Patterns to flag (use ripgrep, report file:line):
1. Arbitrary Tailwind values: rg --type tsx '\b(h|w|p|m|px|py|pt|pb|pl|pr|mx|my|mt|mb|ml|mr|gap|space-x|space-y|top|left|right|bottom|inset)-\[' on the scope above.
2. Hardcoded radius: rg 'rounded-\['
3. Hardcoded colors: rg '(text|bg|border|ring|fill|stroke|from|to|via)-\[#'
4. `!` modifier on any class: rg '\bclassName="[^"]*\b!\w' and rg "\bclassName='[^']*\b!\w"
5. Raw HTML elements where a DS component exists: rg '<button(\s|>)' (should use <Button>), rg '<input\s' (should use <Input>), rg '<select\s' (should use <Select>), rg '<textarea' (should use <Textarea>), rg '<dialog' (should use <Dialog>).
6. Inline style attribute: rg 'style=\{\{'
7. Pattern divergence: list every list page (Bookings, Guests, Rooms, Extras, Tasks) and note for each: which filter component is used, which search component, which empty state component. Just list them; consistency analysis happens in consolidation.

Output format — write to /tmp/bedly-audit-d1-manager.md:

# D1 Manager — DS compliance findings

## Violation summary
| Pattern | Count |
| --- | --- |
| Arbitrary Tailwind | N |
| Hardcoded radius | N |
| Hardcoded color | N |
| ! modifier | N |
| Raw HTML elements | N |
| Inline style | N |

## Findings
For each violation:
- file:line
- snippet (one line)
- pattern category

## Pattern inventory (for consistency check)
List of: page → filter component → search component → empty state component → list card component

Do not fix anything. Do not edit files. Read-only output.
```

- [ ] **Step 2: Verify subagent output**

Read `/tmp/bedly-audit-d1-manager.md`. Confirm: violation summary table present, at least the file:line listing, no edits made (run `git status` — should be unchanged).

- [ ] **Step 3: No commit yet**

This is interim output. Final commit happens at Task 11.

---

## Task 3: D1 static — Guest + check-in DS compliance (parallel with Task 2)

**Files:**
- Create: `/tmp/bedly-audit-d1-guest.md`

- [ ] **Step 1: Dispatch Explore subagent**

Use `Agent` tool with `subagent_type: "Explore"` and breadth `"very thorough"`. Prompt:

```
Audit Bedly Guest booking + check-in source for Design System compliance violations.

Scope (files to search):
- src/app/[propertySlug]/**/*.tsx (the public booking page)
- src/app/book/**/*.tsx
- src/app/guide/**/*.tsx
- src/app/stay/**/*.tsx (check-in v2 wizard, including camera/document extraction screens)
- src/app/checkin/**/*.tsx
- src/components/guest/**/*.tsx
- src/components/booking/**/*.tsx
- src/components/checkin/**/*.tsx

Patterns to flag — identical to the Manager audit (Task 2):
1. Arbitrary Tailwind values (h-[, w-[, p-[, m-[, px-[, py-[, gap-[, top-[, etc.)
2. Hardcoded radius: rounded-[
3. Hardcoded colors: (text|bg|border|ring|fill|stroke)-[#
4. ! modifier on DS classNames
5. Raw HTML elements where DS exists (<button>, <input>, <select>, <textarea>, <dialog>)
6. Inline style attribute
7. Pattern divergence: list booking-flow steps (dates, room, extras, info, payment, confirmation) and the components used in each.

Also: recent commits 4e9b9b3 (multi-guest loop), 2ed7e53 (extract-doc), 4d8b4a8 (camera headers), f26bd14 (camera MediaStream), 4e2cce8 (camera denial) touched the check-in flow heavily — pay extra attention to those files for inconsistencies introduced during rapid fix cycles.

Output format — write to /tmp/bedly-audit-d1-guest.md:

# D1 Guest+Check-in — DS compliance findings

## Violation summary
[table]

## Findings
[file:line + snippet + category]

## Pattern inventory
[booking-flow step → components used]

## Recent-commit hotspots
Note any files from the listed commits that show DS violations — likely introduced under time pressure.

Do not fix anything. Read-only.
```

- [ ] **Step 2: Verify subagent output**

Read `/tmp/bedly-audit-d1-guest.md`. Confirm violation summary, findings list, hotspot section. `git status` clean.

- [ ] **Step 3: No commit yet**

---

## Task 4: D1 static — Marketing + signup DS compliance (parallel with Tasks 2 and 3)

**Files:**
- Create: `/tmp/bedly-audit-d1-landing.md`

- [ ] **Step 1: Dispatch Explore subagent**

Use `Agent` tool with `subagent_type: "Explore"` and breadth `"very thorough"`. Prompt:

```
Audit Bedly Marketing + signup source for Design System compliance violations.

Scope (files to search):
- src/app/page.tsx (root landing)
- src/app/partners/**/*.tsx
- src/app/services/**/*.tsx
- src/app/signup/**/*.tsx
- src/app/setup/**/*.tsx
- src/app/legal/**/*.tsx (privacy, terms, cookie)
- src/components/marketing/**/*.tsx
- src/components/CookieBanner.tsx (if exists)
- src/components/Nav.tsx, Footer.tsx, FAQ.tsx, FadeIn.tsx (marketing components)

Patterns — same 7 categories as Tasks 2/3.

Special checks specific to marketing:
- Coming-soon redirect status: grep src/middleware.ts and src/app/page.tsx for any 'coming-soon' references. Note current state in your report.
- Cross-page nav/footer consistency: are all marketing pages using the same Nav and Footer components? If not, list which ones diverge.
- Cookie banner: is it imported in src/app/layout.tsx, and does it use DS components?

Output format — write to /tmp/bedly-audit-d1-landing.md:

# D1 Marketing+Signup — DS compliance findings

## Violation summary
[table]

## Findings
[file:line + snippet + category]

## Coming-soon redirect status
[current state: active / removed / partial]

## Nav/Footer consistency
[list any divergences]

## Cookie banner
[status: present / absent, DS-compliant: yes / no]

Do not fix anything. Read-only.
```

- [ ] **Step 2: Verify subagent output**

Read `/tmp/bedly-audit-d1-landing.md`. Confirm all sections present. `git status` clean.

- [ ] **Step 3: No commit yet**

---

## Task 5: D3 accessibility — public URLs (parallel with Tasks 2-4)

**Files:**
- Create: `/tmp/bedly-audit-d3-public.md`

- [ ] **Step 1: Load accesslint tools**

`ToolSearch({ query: "accesslint", max_results: 10 })` to load `audit_live`, `explain_rule`, `list_rules`, etc.

- [ ] **Step 2: Audit booking landing page**

Identify the staging URL for the demo property booking landing. Run:

`mcp__accesslint__audit_live({ url: "https://staging.bedly.io/<demo-property-slug>", viewport: { width: 390, height: 844 } })`

If the slug is unknown, first hit `https://staging.bedly.io/manager` (already logged in from Task 1) and find a property slug from the Property settings or a sample booking URL.

- [ ] **Step 3: Audit marketing pages**

Run `audit_live` on:
- `https://staging.bedly.io/`
- `https://staging.bedly.io/partners`
- `https://staging.bedly.io/services`
- `https://staging.bedly.io/legal/privacy`
- `https://staging.bedly.io/legal/terms`

All at 390x844 viewport.

- [ ] **Step 4: Audit signup**

`audit_live` on `https://staging.bedly.io/signup` at 390x844.

- [ ] **Step 5: Aggregate findings to file**

Write `/tmp/bedly-audit-d3-public.md`:

```
# D3 Accessibility — Public URLs

## Summary
| URL | Rule violations | Highest severity |
| --- | --- | --- |
...

## Findings
For each URL, list violations from accesslint output: rule id, severity, element selector, fix hint.
```

- [ ] **Step 6: No commit yet**

---

## Task 6: D2 live audit — Manager mobile

**Files:**
- Create: `/tmp/bedly-audit-d2-manager.md`
- Create: `docs/audits/2026-05-18-mobile-ui-audit/screens/M*.png` (only for Sev1 candidates)

- [ ] **Step 1: Confirm browser still at 390x844 and logged in**

`mcp__claude-in-chrome__tabs_context_mcp()` — confirm Manager tab still open. If timed out, re-login using creds from `/tmp/bedly-audit-creds.txt`.

- [ ] **Step 2: Navigate and audit each Manager screen**

For each screen in the list, perform: navigate → wait for paint → read_page → read_console_messages → screenshot if visual bug → annotate findings inline in `/tmp/bedly-audit-d2-manager.md`.

Screens to visit (in order):
1. `/manager` (Home — KPI cards, today activity, room status, tasks)
2. `/manager/bookings` (list — filters, pagination, search)
3. `/manager/bookings/[any-booking-id]` (detail — quick actions)
4. `/manager/bookings/new` (manual booking form)
5. `/manager/calendar` (week view → toggle month view → click a booked cell → click an empty cell)
6. `/manager/inbox` (list → open a conversation → check AI suggestion UI)
7. `/manager/stats` (KPI cards, charts)
8. `/manager/rooms` (list → detail → edit)
9. `/manager/extras` (list + dialog)
10. `/manager/tasks` (overdue/today/upcoming)
11. `/manager/settings/property`
12. `/manager/settings/team`
13. `/manager/settings/account`

For each screen, check:
- Horizontal scroll at 390px (overflow)
- Touch targets — buttons / nav items visually < ~44px
- Bottom tab bar always visible and functional
- Console errors during navigation (use `read_console_messages` with `pattern: "error|warning|TypeError|undefined"`)
- Visible layout shift on load
- Empty state vs populated state (where applicable, e.g. if Inbox has no messages)

Also check the cross-cutting elements once:
- Notifications bell popover
- Mobile pill search → full-screen overlay
- Bottom tab "More" sheet

- [ ] **Step 3: For each Sev1 visual finding, capture a screenshot**

Use `mcp__claude-in-chrome__javascript_tool` to invoke `html2canvas` or use the browser's screenshot capability. Save to `docs/audits/2026-05-18-mobile-ui-audit/screens/M1-<NNN>.png`. Number the IDs sequentially as you go.

If `html2canvas` is not available, fall back to `mcp__claude-in-chrome__gif_creator` for a one-frame capture.

- [ ] **Step 4: Write findings**

Final structure of `/tmp/bedly-audit-d2-manager.md`:

```
# D2 Manager Live — Findings

## Per-screen notes
### Home (/manager)
- Console: [any errors]
- Layout: [issues at 390px]
- Interactions: [dead clicks, broken nav]

### Bookings list (/manager/bookings)
...

## Candidate Sev1 findings
- M1-001 — [title] — [screen] — [evidence: screenshot path or console excerpt] — [why Sev1]
...

## Candidate Sev2 findings
- M2-001 — [title] — [screen] — [evidence: file:line where the offending component lives, if traceable]
...

## Candidate Sev3 findings
- M3-001 — [title] — [screen] — [observation]
...
```

- [ ] **Step 5: No commit yet**

---

## Task 7: D2 live audit — Guest + check-in mobile

**Files:**
- Create: `/tmp/bedly-audit-d2-guest.md`
- Create: `docs/audits/2026-05-18-mobile-ui-audit/screens/G*.png` (Sev1 only)

- [ ] **Step 1: Confirm viewport still 390x844**

Re-run `resize_window` if needed.

- [ ] **Step 2: Navigate and audit each guest screen**

You'll need a sample booking from the demo data to access guide/check-in routes. Find one via Manager → Bookings → pick any confirmed booking → note its ID.

Screens to visit:
1. `/<demo-property-slug>` — public booking landing
2. Booking flow walkthrough: select dates → pick room → select extras → enter guest info → reach payment screen (do NOT submit a real payment; just verify UI of payment step)
3. After abandoning the payment, navigate directly to the confirmation route if accessible, otherwise skip — note as "unable to reach confirmation without paying".
4. `/guide/<bookingId>` — digital guest guide
5. AI concierge chat (inside guide page) — send one test message, verify reply
6. `/stay/<bookingId>` or `/checkin/<bookingId>` (the v2 wizard) — walk through:
   - Identity entry
   - Document upload / extraction
   - De visu camera screen (especially: was `c469b09`/`0997bc8`/`ed90b0b` regression fixed? camera permission flow, MediaStream attach)
   - Multi-guest loop (commit `4e9b9b3` — does adding a second guest work without remounting?)

For each, check the same axes as Task 6: overflow, touch targets, console errors, layout shift, state transitions.

Special attention to recent fix areas — these are high-regression-risk:
- Camera denial UI (commit `4e2cce8`)
- Document detection (commit `2ed7e53`)
- Camera HTTP headers (commit `4d8b4a8` — should be infrastructure, but verify camera grants permission on /stay/* in real browser)

- [ ] **Step 3: Capture screenshots for Sev1 candidates**

Save to `docs/audits/2026-05-18-mobile-ui-audit/screens/G1-<NNN>.png`.

- [ ] **Step 4: Write findings**

Same structure as Task 6, write to `/tmp/bedly-audit-d2-guest.md`. IDs use `G` prefix.

- [ ] **Step 5: No commit yet**

---

## Task 8: D2 live audit — Marketing + signup mobile

**Files:**
- Create: `/tmp/bedly-audit-d2-landing.md`
- Create: `docs/audits/2026-05-18-mobile-ui-audit/screens/L*.png` (Sev1 only)

- [ ] **Step 1: Confirm viewport 390x844**

- [ ] **Step 2: Navigate and audit each landing screen**

Screens (in order):
1. `/` — check whether coming-soon redirect is active (compare to D1 Task 4 finding)
2. `/partners`
3. `/services`
4. `/signup`
5. `/setup` (if reachable as signed-in user; otherwise note "post-signup only")
6. `/legal/privacy`
7. `/legal/terms`
8. `/legal/cookie` (or wherever the cookie policy lives)

Cross-cutting:
- Cookie banner: does it appear on first load? Is it dismissible? Is layout broken at 390px?
- Nav: same on every page? Hamburger menu functional?
- Footer: same on every page? Links work?

- [ ] **Step 3: Capture screenshots for Sev1 candidates**

Save to `docs/audits/2026-05-18-mobile-ui-audit/screens/L1-<NNN>.png`.

- [ ] **Step 4: Write findings**

Write to `/tmp/bedly-audit-d2-landing.md`. IDs use `L` prefix.

- [ ] **Step 5: No commit yet**

---

## Task 9: D3 accessibility — authed Manager

**Files:**
- Create: `/tmp/bedly-audit-d3-manager.md`

- [ ] **Step 1: Audit authed Manager URLs**

The accesslint tool `audit_live` runs against URLs. Authed URLs need an active session — `audit_live` should reuse the same Chrome session if the browser MCP is connected, but verify behavior. If `audit_live` cannot authenticate, fall back to `audit_browser_collect` from the live DOM in the existing tab.

Run on:
- `/manager`
- `/manager/bookings`
- `/manager/calendar`
- `/manager/inbox`
- `/manager/settings/property`

If results suggest a recurring pattern (e.g. same missing label across all screens), run on one more to confirm — don't audit all 13 if findings repeat.

- [ ] **Step 2: Write findings**

Write to `/tmp/bedly-audit-d3-manager.md`:

```
# D3 Accessibility — Authed Manager

## Summary
| URL | Rule violations | Highest severity |

## Findings
[rule id, severity, selector, fix hint]
```

- [ ] **Step 3: No commit yet**

---

## Task 10: Consolidate findings into final report

**Files:**
- Create: `docs/audits/2026-05-18-mobile-ui-audit.md`

- [ ] **Step 1: Read all interim files**

Read in order:
- `/tmp/bedly-audit-d1-manager.md`
- `/tmp/bedly-audit-d1-guest.md`
- `/tmp/bedly-audit-d1-landing.md`
- `/tmp/bedly-audit-d3-public.md`
- `/tmp/bedly-audit-d2-manager.md`
- `/tmp/bedly-audit-d2-guest.md`
- `/tmp/bedly-audit-d2-landing.md`
- `/tmp/bedly-audit-d3-manager.md`

- [ ] **Step 2: Classify every finding against the rubric**

For each candidate finding from the interim files, apply the severity rubric from the spec (`docs/superpowers/specs/2026-05-18-mobile-ui-audit-design.md`). When uncertain, choose the higher severity (tie-break rule from the spec).

Reclassify D1 violations:
- Arbitrary Tailwind / hardcoded values / `!` modifier → Sev2 by default (DS compliance)
- Raw HTML where DS exists → Sev2 (custom-component-instead-of-DS)
- Inline style → Sev2

Reclassify D3 violations:
- Touch target < 24px, contrast < 3:1 large text → Sev1
- Contrast < 4.5:1 normal text, missing labels, missing focus-visible → Sev2
- All others from accesslint → Sev3 unless they block use

Reclassify D2 candidates by their nature (Sev1 functional/layout, Sev2 inconsistency, Sev3 polish — already pre-classified by the live auditor).

- [ ] **Step 3: Deduplicate**

If the same root cause appears across dimensions (e.g. D1 finds a `h-[72px]` and D2 finds the same layout issue), merge into one finding referencing both evidences. Keep one ID.

- [ ] **Step 4: Assign final IDs**

Renumber sequentially per surface+severity. Format: `<Surface><Sev>-<NNN>` (e.g. `M1-001`, `G2-014`, `L3-007`).

- [ ] **Step 5: Write the report**

Use the exact structure from the spec. Skeleton:

```markdown
# Mobile UI Audit — 2026-05-18

**Viewport:** 390×844 (iPhone 14 Pro)
**Surfaces audited:** Manager, Guest+Check-in, Marketing+Signup
**Source spec:** docs/superpowers/specs/2026-05-18-mobile-ui-audit-design.md

## Executive Summary

- Total findings: X (Sev1: a, Sev2: b, Sev3: c)
- Most problematic surface: [Manager / Guest / Marketing]
- Recommended fix order: [batch suggestion, 1-3 sentences]
- Estimated fix effort: [S/M/L range across batches]

## Findings by Severity

### Sev1 — Blocker (X items)

#### M1-001 — [short title]
- **Surface:** Manager
- **Screen:** /manager/bookings at 390px
- **Evidence:** `docs/audits/2026-05-18-mobile-ui-audit/screens/M1-001.png` — and/or `src/app/manager/bookings/page.tsx:142`
- **Why Sev1:** [rubric criterion]
- **Fix proposal:** [1-2 sentences, no code]
- **Effort:** S | M | L

[repeat per finding]

### Sev2 — Inconsistencies (X items)
[same format]

### Sev3 — Polish (X items)
[compact format — group similar findings under one bullet if 3+ duplicates exist]

## Findings by Surface

| Surface | Sev1 | Sev2 | Sev3 | Total |
| --- | --- | --- | --- | --- |
| Manager | a | b | c | a+b+c |
| Guest | a | b | c | a+b+c |
| Landing | a | b | c | a+b+c |

## Recommended Fix Batches

1. **Batch 1 — Sev1 blockers** ([N] items, est. effort): ship before 1 June launch
2. **Batch 2 — Sev2 DS compliance** ([N] items, est. effort): single sweep PR
3. **Batch 3 — Sev2 UX inconsistencies** ([N] items, est. effort)
4. **Batch 4 — Sev3 polish** ([N] items): at your discretion, post-launch acceptable

## Out of scope / Deferred

[Items observed but excluded — e.g. password reset flow not audited, Stripe billing portal external]

## Methodology footer

Generated per spec `docs/superpowers/specs/2026-05-18-mobile-ui-audit-design.md`.
Dimensions executed: D1 (static, 3 parallel Explore subagents), D2 (live mobile via claude-in-chrome at 390×844), D3 (accesslint-audit on public + authed URLs).
No code edits during audit.
```

- [ ] **Step 6: Verify completeness**

Self-check before committing:
- Every finding has an ID, surface, screen, evidence, severity rationale, fix proposal, effort.
- Executive summary numbers add up correctly.
- Surface table totals match per-severity sections.
- Screenshots referenced exist on disk.

---

## Task 11: Commit + push + deliver

**Files:**
- `docs/audits/2026-05-18-mobile-ui-audit.md`
- `docs/audits/2026-05-18-mobile-ui-audit/screens/*.png`

- [ ] **Step 1: Stage report and screenshots**

```bash
git add docs/audits/2026-05-18-mobile-ui-audit.md docs/audits/2026-05-18-mobile-ui-audit/
git status
```

Expect: report .md and screenshot .png files staged. No other files (interim notes are in /tmp and not tracked).

- [ ] **Step 2: Commit**

```bash
git commit -m "$(cat <<'EOF'
docs(audit): mobile UI audit 2026-05-18

Findings across Manager, Guest+check-in, Marketing+signup at 390px.
See report for severity counts and recommended fix batches.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

- [ ] **Step 3: Push**

```bash
git push origin main
```

Per user preference (staging-first): push to `main` (= staging). Do not promote to production.

- [ ] **Step 4: Cleanup temp files**

```bash
rm -f /tmp/bedly-audit-creds.txt /tmp/bedly-audit-d1-*.md /tmp/bedly-audit-d2-*.md /tmp/bedly-audit-d3-*.md
```

- [ ] **Step 5: Report back to user**

Output a summary in chat:
- Path to report
- Total findings + per-severity counts
- Recommended top batch
- Explicit deploy line: report on staging (main), GitHub URL.

Then ask: "Approve priorities and recommended batches? Next step is `writing-plans` again to generate the fix plan from this report."

---

## Self-Review Checklist (run after writing this plan)

- [x] Spec coverage: every spec section maps to at least one task
  - Severity rubric → applied in Task 10 Step 2
  - D1/D2/D3/D4 dimensions → Tasks 2-4 (D1), 6-8 (D2), 5+9 (D3), opportunistic in Tasks 6-8 (D4)
  - Coverage map (23 screens) → enumerated in Tasks 6, 7, 8
  - Access strategy (demo on staging) → Task 1
  - Report format → Task 10 Step 5
  - Success criteria → verified in Task 10 Step 6
- [x] Placeholders: none — every step has concrete commands, paths, or content templates
- [x] Type consistency: finding ID convention `<Surface><Sev>-<NNN>` used consistently (M/G/L prefixes match spec)
- [x] Tool prerequisites declared (claude-in-chrome + accesslint via ToolSearch)
- [x] No code edits during audit (explicit "no commit yet" between tasks 2-9, final commit only in Task 11)
