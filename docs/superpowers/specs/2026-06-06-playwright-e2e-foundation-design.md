# Spec — Playwright E2E: foundation + Wave 1 (guest booking path)

**Date:** 2026-06-06
**Origin:** On 6 June, two manual test sessions by the founder found 4 real bugs that 984 green unit tests could not see — all on the guest booking surface: (1) widget restore past the rooms step → silently dead pay button, (2) party-size fields validated by Zod but never forwarded to `submitBooking` → single rooms unbookable + wrong pricing, (3) confirmation screen showing base room price instead of the real total (#316), (4) staging emails carrying production links (`NEXT_PUBLIC_SITE_URL` missing on the Vercel Preview env) → cancel link "Booking not found". Bugs 1–3 are app-level integration gaps; bug 4 is an environment-config gap. The E2E strategy must cover both classes.

## Decision

Adopt Playwright in two layers, built in waves. This spec covers the **foundation + Wave 1** only.

- **Layer A — full E2E suite in CI** (per-PR, blocking): app built and run in GitHub Actions against a **local Supabase via Docker** (`supabase start`), migrations 001→latest applied from scratch, deterministic `seed.sql`. Catches app-level integration bugs before merge. Would have caught bugs 1–3.
- **Layer B — read-only smoke pack on staging** (post-deploy): a handful of non-destructive checks against the real environment. Catches env-config bugs. Would have caught bug 4.

**Wave roadmap** (each later wave gets its own spec when due):
1. **Wave 1 (this spec):** guest booking widget + cancellation.
2. Wave 2: stay portal / check-in wizard (manifest, docs, companion links).
3. Wave 3: manager core (manual booking, confirm, critical settings).
Marketing pages: never (no E2E value).

## Architecture

```
e2e/                                ← Playwright tests, OUTSIDE src/ (excluded from vitest)
  booking-widget.spec.ts
  cancel.spec.ts
  fixtures/seed.sql                 ← deterministic test data (see below)
  helpers/                          ← booking-flow page helpers, db readers
playwright.config.ts                ← two projects: chromium desktop + mobile (390px viewport)
.github/workflows/e2e.yml           ← separate job from the existing CI workflow
```

### CI pipeline (Layer A)

1. `supabase start` (Docker; supabase CLI pinned) → applies `supabase/migrations/*` from zero. **Side benefit: the migration chain 001→latest is verified on every PR** — today nothing tests that it runs clean from scratch.
2. `psql < e2e/fixtures/seed.sql`.
3. `next build && next start` with test env:
   - **Twilio: unset** → the existing dev-mode path accepts OTP `000000` (designed for this).
   - **Stripe: test keys.** Pay-now tests stop at the checkout-session assertion and then simulate the `checkout.session.completed` webhook with a test signature — the Stripe-hosted page is never automated (their DOM, their breakage).
   - **Resend: unset** → email sending no-ops/logs; tests read tokens and links from the DB, never from an inbox.
4. `playwright test` — both viewport projects. Trace + screenshot on failure, uploaded as CI artifacts.
5. Runs on **every PR**, blocking. Time budget: **< 8 minutes total** (supabase start ≈ 1–2 min, build ≈ 2–3 min, tests ≈ 2–3 min). If the suite outgrows the budget, shard before downgrading to non-blocking.

### Seed data (deterministic, the regression museum)

Property "E2E Hotel" (EUR): single room **max_guests = 1** (bug-2 fixture), double room with `base_guests=2` + `extra_adult_fee` (pricing fixture), `allow_pay_at_property = true`, `bank_transfer.enabled = true`, 2-tier cancellation policy (100% until D-2, 0% after). Property "E2E Stripe-only" (no unpaid options). Guests: `e2e-verified@test.bedly.io` with `phone_verified=true` (returning-guest path); new-guest tests generate per-run random emails (`e2e-{runId}@test.bedly.io`) to dodge the 60-second booking dedup window. Seed is idempotent (`on conflict do nothing` / fixed UUIDs) so local re-runs work.

## Wave 1 scenarios (≈12)

Regression tests for today's bugs first, then the matrix:

| # | Scenario | Asserts |
|---|----------|---------|
| 1 | Pay-now, new guest, double room | checkout session created (URL host + amount); simulated webhook → booking `confirmed`; totals match server recalc |
| 2 | Pay-at-property, returning verified guest | OTP auto-skipped ("verified" state shown); booking `pending` + `pending_payment_method=on_arrival` |
| 3 | Pay-at-property, new guest | OTP block appears on selecting the option; dev code `000000` verifies; booking created; `guests.phone_verified=true` |
| 4 | Bank transfer, new guest | OTP required; redirect to bank-transfer instructions page; `payment_due_at` set |
| 5 | **Bug-2 regression:** single room (max 1), 1 adult | bookable; server stores `adults=1`; with 2 adults the widget/server rejects with visible error |
| 6 | **Pricing regression:** double room, 3 adults | extra-adult fee in widget total AND in `bookings.total` (server recalc equality) |
| 7 | **Bug-1 regression:** mid-flow reload at review | restore lands on rooms step, dates preserved, no dead button; flow completable |
| 8 | **Bug-3 regression (#316):** confirmation screen | shown total equals `bookings.total`; no "paid" wording for unpaid methods |
| 9 | OTP wrong code | error shown, retry allowed, confirm stays disabled |
| 10 | Terms checkbox gate | pay button disabled until ticked; `rental_agreements` row written after booking |
| 11 | Cancel via email link (URL from DB template logic) | policy + refund preview rendered; email confirm → booking `cancelled`, refund branch asserted |
| 12 | Cancel after free-cancellation deadline | 0% refund shown; cancellation still possible |

Helpers keep specs readable (`completeDatesStep()`, `fillGuestInfo()`, …); selectors via `getByRole`/visible text, no test-ids unless a control is genuinely unreachable.

## Layer B — staging smoke (read-only, post-deploy)

GitHub Action triggered by the Vercel deployment webhook (or `workflow_run` on push to main), 4 checks, < 1 minute, never writes:

1. `/api/health` all-green.
2. `GET /book/{seeded-property}` renders (200 + widget markup present).
3. `GET /api/booking/cancel-info?ref={permanent seed booking}` returns the booking (a never-cancelled fixture booking lives in staging DB).
4. **Email-link domain check (bug-4 class):** assert the deploy's `NEXT_PUBLIC_SITE_URL` resolves to the staging host — via a tiny authenticated debug endpoint (`/api/debug/base-url`, gated to non-production + secret header) that echoes the value the email templates will use.

Failure pings Slack (existing `notifySlack` channel).

## Non-goals

- Automating Stripe's hosted checkout page (their DOM — flaky by design).
- Real SMS/email delivery testing (dev-mode OTP + DB-read links are the contract).
- Manager-side flows, stay portal, guide (Waves 2–3).
- Cross-browser matrix beyond chromium desktop + mobile viewport (webkit/firefox only if guest-reported bugs ever point there).
- Visual regression screenshots (separate concern, separate tool if ever).

## Risks / mitigations

- **Migration chain breaks from scratch** (likely on first run — some migrations may assume manually-applied state): fix the migrations; that's the feature, not a bug of the plan.
- **Flakiness budget:** any test that fails twice without a code cause gets quarantined (`test.fixme`) within 24h and a tracking issue — a red-but-ignored suite is worse than no suite.
- **Concurrent-session conflicts:** implementation happens in an isolated git worktree (another session is active on this checkout).
