# Implementation Guide

## Running a Full Audit

### 1. Page-by-Page Audit
For each page in the product:
1. Open the page (or Read the source file)
2. Run the Quick Diagnostic (10 questions, 60 seconds)
3. Walk through each of the 10 Nielsen heuristics
4. Record findings in the [audit template](audit-template.md)
5. Rate each finding with severity 0-4
6. Calculate the per-heuristic score

### 2. Codebase Audit
Run the automated searches from [codebase-audit.md](codebase-audit.md):
1. Use Grep to find pattern violations across all page files
2. Count violations per category
3. Cross-reference with the page-by-page findings
4. Add code-specific findings to the report

### 3. Flow Audit
Test the 3-5 most critical user flows end-to-end:
1. Define the task ("Create a booking and confirm it")
2. Walk through each step as a first-time user
3. Note every moment of hesitation, confusion, or friction
4. Record which heuristic is violated at each friction point

### 4. Report Generation
Compile findings into the standard output format:
1. Overall score (10-point scale)
2. Per-heuristic scores table
3. Trunk Test results
4. Critical findings (severity 3-4) with recommendations
5. Minor findings (severity 1-2)
6. Top 5 priorities
7. Quick wins

## Scoring Example

A page with:
- 1 catastrophic issue (severity 4): -3 points
- 2 major issues (severity 3): -4 points
- 3 minor issues (severity 2): -3 points

Scores: 10 - 3 - 4 - 3 = 0 → floored at 0/10

A page with:
- 0 catastrophic
- 1 major (severity 3): -2 points
- 2 minor (severity 2): -2 points
- 3 cosmetic (severity 1): -1.5 points

Score: 10 - 2 - 2 - 1.5 = 4.5/10

## When to Re-Audit

- After fixing severity 3-4 issues: re-audit those specific heuristics
- After major feature launch: full audit on new pages
- Quarterly: Quick Diagnostic on all pages (30 min)
- After redesign: full audit with flow testing
