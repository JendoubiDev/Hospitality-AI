---
name: ux-heuristics
description: |
  Evaluate and improve interface usability using heuristic analysis. Use when the user mentions "usability audit", "UX review", "users are confused", "heuristic evaluation", "form usability", or "navigation problems". Covers Nielsen's 10 heuristics, Krug's principles, severity ratings, SaaS-specific patterns, and codebase-level auditing. Trigger with 'ux', 'heuristics'.
allowed-tools: Read, Glob, Grep
license: MIT
author: Wondelai <hello@wondelai.com>
version: 2.0.0
compatible-with: claude-code, codex, openclaw
---

# UX Heuristics Framework

Practical usability principles for evaluating and improving user interfaces. Based on a fundamental truth: users don't read, they scan.

## Core Principle

**"Don't Make Me Think"** - Every page should be self-evident. If something requires thinking, it's a usability problem.

**The foundation:** Users have limited patience and cognitive bandwidth. The best interfaces are invisible -- they let users accomplish goals without ever stopping to wonder "What do I click?" or "Where am I?" Every question mark that pops into a user's head adds to cognitive load and increases the chance they'll leave. Design for scanning, satisficing, and muddling through -- because that's what users actually do.

---

## How to Run an Audit

### Step 1: Define Scope
Decide what to audit: a single page, a flow (onboarding, checkout), or the full product. Full-product audits should be broken into page-by-page passes.

### Step 2: Walk Each Heuristic
For each of the 10 Nielsen heuristics + 4 Krug laws, check every screen against the checklist. Use the [audit template](references/audit-template.md) to record findings.

### Step 3: Rate Severity
Every finding gets a severity score (0-4) based on frequency, impact, and persistence.

### Step 4: Score the Interface
Calculate a per-heuristic score (0-10) and an overall weighted score. See **Scoring Method** below.

### Step 5: Prioritize and Report
Group findings by severity. The output is a prioritized action plan, not a list of complaints.

### Codebase Audit (for code-aware tools)
When auditing from code, use these search patterns to find violations programmatically. See [references/codebase-audit.md](references/codebase-audit.md) for the full list.

---

## Scoring Method

Rate each of the 10 Nielsen heuristics on a 0-10 scale:

| Score | Meaning |
|-------|---------|
| 0-2 | Broken: multiple catastrophic/major issues |
| 3-4 | Weak: frequent major issues |
| 5-6 | Fair: some minor issues, no catastrophic |
| 7-8 | Good: mostly minor/cosmetic issues |
| 9-10 | Excellent: no significant issues found |

**Per-heuristic scoring rubric:**
- Start at 10
- Subtract 3 for each severity-4 (catastrophic) issue
- Subtract 2 for each severity-3 (major) issue
- Subtract 1 for each severity-2 (minor) issue
- Subtract 0.5 for each severity-1 (cosmetic) issue
- Floor at 0

**Overall score** = average of all 10 heuristic scores, rounded to one decimal.

**Goal: 8.0+ for production SaaS.** Anything below 6.0 indicates significant usability risk.

---

## Krug's Four Laws of Usability

### 1. Don't Make Me Think
Every question mark in a user's head adds cognitive load. Clever names lose to clear names. Marketing-speak creates friction; plain language removes it.

**What to check:**
- Are all labels self-evident? ("Sign in" not "Access your account portal")
- Are CTAs action verbs? ("Create account" not "Submit")
- Do links describe their destination? ("View all rooms" not "Click here")
- Would a first-time user understand every element without help?

### 2. It Doesn't Matter How Many Clicks
Three confident clicks beat one confusing click. Users abandon when confused, not when they've clicked too many times.

**What to check:**
- Is each step in a flow obvious and confidence-building?
- Do progress indicators show where the user is?
- Can the user always tell what will happen next?

### 3. Get Rid of Half the Words
Then get rid of half of what's left. Every unnecessary word competes with the words that matter.

**What to check:**
- Is there "happy talk" that can be removed? ("Welcome to our platform!")
- Are instructions actually read, or can they be cut?
- Can error messages be shorter while staying helpful?
- Is every word earning its place?

### 4. The Trunk Test
If dropped on any random page, can the user immediately answer: What site is this? What page am I on? What are the major sections? What are my options? Where am I in the hierarchy? How can I search?

**What to check:**
- Is the logo/brand always visible?
- Does the page have a clear, descriptive heading?
- Is the current section highlighted in navigation?
- Are breadcrumbs present on inner pages?
- Is search findable from every page?

See: [references/krug-principles.md](references/krug-principles.md) for full methodology.

---

## Nielsen's 10 Usability Heuristics

### 1. Visibility of System Status
Keep users informed through timely feedback. Loading states, confirmations, progress bars, error messages. Silent failures destroy trust.

### 2. Match Between System and Real World
Speak users' language. Use "Sign in" not "Authenticate", "Search" not "Query." One term per concept, everywhere.

### 3. User Control and Freedom
Clear "emergency exits." Undo beats confirmation dialogs. Every flow needs cancel/exit. Back buttons must never break.

### 4. Consistency and Standards
Same words, styles, and behaviors mean the same thing throughout. Internal consistency (your app) and external consistency (platform conventions).

### 5. Error Prevention
Prevent problems before they occur. Constrained inputs, autocomplete, sensible defaults, "unsaved changes" warnings.

### 6. Recognition Rather Than Recall
Show options, don't require memorization. Breadcrumbs, recent searches, pre-filled fields, dropdowns with human-readable values.

### 7. Flexibility and Efficiency of Use
Serve both novices and experts. Keyboard shortcuts, bulk actions, command palettes. Progressive disclosure for complexity.

### 8. Aesthetic and Minimalist Design
Every element must earn its place. One primary CTA per screen. Signal-to-noise ratio determines usability.

### 9. Help Users Recover from Errors
Three parts: what happened, why, how to fix it. Plain language, specific instructions, never blame the user, preserve their input.

### 10. Help and Documentation
Searchable, task-focused, contextual. Inline help, tooltips, knowledge base, guided tours.

See: [references/nielsen-heuristics.md](references/nielsen-heuristics.md) for detailed examples, violations, and fix patterns.

---

## SaaS-Specific Patterns

These patterns appear in every SaaS product and have known-good solutions:

### Loading States
| Pattern | Good | Bad |
|---------|------|-----|
| Page load | Skeleton placeholders matching layout | Blank white page or spinner |
| Data fetch | Skeleton for each data section | Single spinner for entire page |
| Action | Inline spinner on the button | Page-level loading overlay |
| Background | Toast notification when done | No feedback |

### Empty States
| Pattern | Good | Bad |
|---------|------|-----|
| First use | Icon + title + description + CTA | "No data" |
| Filtered empty | "No results for X. Try different filters." | Same as first use |
| Error empty | Error description + retry button | "Something went wrong" |

### Toast/Notification Patterns
| Pattern | Good | Bad |
|---------|------|-----|
| Success | Brief confirmation: "Room created" | "Your room has been successfully created in the system" |
| Error | What failed + how to fix | "Error" or "Something went wrong" |
| Undo | Action label + Undo button (5s) | No undo option |
| Destructive | Confirmation dialog before action | Toast after irreversible action |

### Form Patterns
| Pattern | Good | Bad |
|---------|------|-----|
| Validation | Inline on blur, specific message | On submit only, generic message |
| Required fields | Mark optional (most should be required) | Asterisks on required fields |
| Dirty detection | "Unsaved changes" banner + sticky save | No indication |
| Error recovery | Preserve all input, highlight error fields | Clear form on error |
| Submit button | Disabled when invalid, loading state on click | No feedback |

### Navigation Patterns
| Pattern | Good | Bad |
|---------|------|-----|
| Sidebar | Grouped by function, active state visible | Flat list of 15+ items |
| Mobile | Bottom tab bar for primary actions | Hamburger menu only |
| Settings | Popover or dedicated page per section | Single long scrolling page |
| Breadcrumbs | On all inner pages | Only on some pages |

---

## Severity Rating Scale

| Severity | Rating | Description | Priority |
|----------|--------|-------------|----------|
| **0** | Not a problem | Disagreement, not usability issue | Ignore |
| **1** | Cosmetic | Minor annoyance, low impact | Fix if time |
| **2** | Minor | Causes delay or frustration | Schedule fix |
| **3** | Major | Significant task failure | Fix soon |
| **4** | Catastrophic | Prevents task completion | Fix immediately |

**Rating factors:** Frequency (how often?) x Impact (how bad?) x Persistence (one-time or ongoing?)

---

## Common Mistakes

| Mistake | Why It Fails | Fix |
|---------|-------------|------|
| Mystery meat navigation | Icons without labels force guessing | Add text labels |
| Too many choices | Decision paralysis | Reduce to 7 +/- 2 |
| No "you are here" | Users feel lost | Highlight current nav item |
| No inline validation | Submit-error-scroll cycle | Validate on blur |
| Wall of text | Nobody reads | Headings, bullets, whitespace |
| Jargon in labels | Users don't speak your language | Plain language, user-test |
| No loading indicators | System seems broken | Skeleton, spinner, progress |
| Tiny tap targets | Mobile users misclick | Minimum 44x44px |
| Hover-only info | Mobile/keyboard users miss it | Always-visible alternatives |
| No undo | Users afraid to act | Undo for all non-destructive actions |
| Poor error messages | "Invalid input" is useless | What's wrong + how to fix |
| Low contrast | Unreadable | WCAG AA 4.5:1 minimum |
| Inconsistent nav | Can't find things | Fixed position, every page |
| Broken back button | Violates browser contract | Never hijack history |

---

## Quick Diagnostic

Run this on any page in 60 seconds:

| Question | If No → |
|----------|---------|
| Can I tell what site/page this is immediately? | Add logo, page title, breadcrumbs |
| Is the main action obvious? | Create visual hierarchy, single primary CTA |
| Is the navigation clear? | Apply Trunk Test, add "you are here" |
| Can I find search? | Visible search in header |
| Does the system show what's happening? | Add loading, confirmations, progress |
| Are error messages helpful? | Rewrite: what happened + how to fix |
| Can users undo or go back? | Add undo, cancel, back everywhere |
| Does it work without hover? | Replace hover-only with visible alternatives |
| Are all interactive elements labeled? | Add text labels or aria-labels |
| Does anything make me think "huh?" | Simplify it |

---

## Audit Output Format

The audit report should follow this structure:

```
## UX Heuristic Audit: [Product/Page Name]
Date: YYYY-MM-DD

### Overall Score: X.X/10

### Scores by Heuristic
| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | X/10 | ... |
| ... | ... | ... | ... |

### Trunk Test: PASS / FAIL
[Results of 6 questions]

### Critical Findings (Severity 3-4)
| # | Finding | Heuristic | Severity | Page | Recommendation |
|---|---------|-----------|----------|------|----------------|

### Minor Findings (Severity 1-2)
[Same format]

### Top 5 Priorities
1. ...
2. ...

### Quick Wins
[Low effort, high impact fixes]
```

---

## Heuristic Conflicts

When heuristics contradict: Simplicity vs. Flexibility → progressive disclosure. Consistency vs. Context → consistent patterns, contextual prominence. Efficiency vs. Error Prevention → prefer undo over confirmation dialogs.

See: [references/heuristic-conflicts.md](references/heuristic-conflicts.md) for resolution frameworks.

---

## Dark Patterns Recognition

Dark patterns violate heuristics deliberately to manipulate users: forced continuity, roach motel, confirmshaming, hidden costs. Recognize and avoid.

See: [references/dark-patterns.md](references/dark-patterns.md) for complete taxonomy and ethical alternatives.

---

## Reference Files

- [krug-principles.md](references/krug-principles.md): Full Krug methodology, scanning behavior, navigation clarity
- [nielsen-heuristics.md](references/nielsen-heuristics.md): Detailed heuristic explanations with examples
- [audit-template.md](references/audit-template.md): Structured heuristic evaluation template
- [codebase-audit.md](references/codebase-audit.md): Automated code-level patterns to grep for violations
- [dark-patterns.md](references/dark-patterns.md): Categories, examples, ethical alternatives
- [wcag-checklist.md](references/wcag-checklist.md): Complete WCAG 2.1 AA checklist
- [cultural-ux.md](references/cultural-ux.md): RTL, color meanings, localization
- [heuristic-conflicts.md](references/heuristic-conflicts.md): Conflict resolution frameworks

## Credits

Based on usability principles by Steve Krug (*"Don't Make Me Think"*) and Jakob Nielsen (*10 Usability Heuristics*, Nielsen Norman Group).
