# Plan — Open-issues batch (2026-07-12)

Covers the 7 open issues in `docs/Issues12072026.png`: #463, #430, #429 (backlog of ~20 sub-items), #428, #427, #426, #425.

## Current-state verification (done 2026-07-12 — the issue list is partially stale)

- **D-8 (#429) is ALREADY DONE** — `/api/rooms` has `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` (`src/app/api/rooms/route.ts:62`) and is in `PUBLIC_API_PATHS` (`src/proxy.ts:106` with a D-8 comment). Tick it off in #429.
- **B-8 (#429) is ~95% done** — the checkin-photo route already writes to the private bucket with signed URLs (migration 120, `src/app/api/manager/checkin-photo/route.ts:24,101`). The current branch `fix/462-checkin-photo-backfill` adds the backfill script for pre-existing photos (`scripts/backfill-checkin-photos.mjs`, one unmerged commit `bda14c3a`). Remaining: open/merge the PR, run the backfill on staging + production, tick B-8.
- **#463 pre-check exists, race remains** — `process-checkout-session.ts:154-170` has the C·N-3 pre-check; the fallback insert at `:196-204` still throws on 23505. `reconcile-stripe/route.ts` already treats 23505 as benign on the bookings-update path (`:249`) but its fresh `payments.insert` (`:299-307`) is unguarded.
- **CSP (#426)** — dual-header setup in `src/proxy.ts` (enforced legacy CSP + nonce-based Report-Only at `:284-286`); violations flow to Sentry via `/api/csp-report` tagged `csp_directive` / `csp_page` / `csp_blocked_uri`.
- **C-10 (#429) confirmed open** — `bookings/manual/route.ts:175` stores client-sent `total` verbatim.

## Sequencing overview

| Wave | Content | Type |
|------|---------|------|
| 0 | Ship #462 backfill (current branch) → closes B-8 | in flight |
| 1 | #463 — 23505 catch on webhook + reconcile inserts | bug, small PR |
| 2 | #429 quick wins: D-7, D-13, C-10, B-9, A-8 | 4-5 small PRs |
| 3 | #426 CSP enforcement — telemetry-gated rollout | security, staged |
| 4 | #429 medium items: D-9, D-12, D-10, D-11, E-10, B-7, B-10, B-6, A-7, C-11, E-9, E-11, E-8, B-11, A-6 | pick-up backlog |
| — | Decision memo for Giuseppe: #427, #430; DR rehearsal #428 | not code |
| deferred | #425 marketing CDN caching | pre-public-launch |

One PR per item (per #429's own instruction). Migrations staging-first, parity-check before promote (project convention).

---

## Wave 0 — finish B-8 (current branch)

1. Push `fix/462-checkin-photo-backfill`, open PR, merge.
2. Run `scripts/backfill-checkin-photos.mjs` against staging, verify emails/stay-portal still render photos (signed URLs), then run against production.
3. Tick B-8 in #429.

## Wave 1 — #463: treat 23505 as success (closes the C·N-3 race)

**`src/lib/stripe/process-checkout-session.ts`** — wrap the fallback insert (`:196-204`): on `insertErr.code === "23505"`, return/ack instead of throwing (a concurrent reconcile/webhook committed the row first; the pre-check at `:162` covers redelivery, this covers true simultaneity). Keep throwing on any other error so `withRetry`/Stripe redelivery still fire.

**`src/app/api/bookings/[ref]/reconcile-stripe/route.ts`** — same guard on the fresh insert at `:299-307` (currently un-checked; a 23505 here means the webhook won — treat as `alreadyConfirmed`-equivalent success). Refund inserts (`:328`) already log-and-continue; leave them.

**Tests** — this partially chips at the #93 gap: add a unit test for `processCheckoutSession` mocking the Supabase insert to return `{code: "23505"}` and asserting no throw; same for reconcile. Follow the existing webhook test patterns.

**Done =** simulated concurrent insert acks cleanly; all suites green; issue #463 closed.

## Wave 2 — #429 quick wins (one PR each)

1. **D-7 — async language detection.** `messages/route.ts:253` (and `conversations/route.ts:184`) block the send on `detectLanguage`. Insert immediately with `detected_lang=null`, then fire-and-forget the detection + update (or tight-timeout Haiku call). Verify inbox still shows translations after a beat.
2. **D-13 — batch reminder-cron emails.** `review-requests` cron sends serially (~60s at 150/day). Chunked `Promise.allSettled` (mirror the Stripe crons' pattern). Apply the same to the other reminder crons while there.
3. **C-10 — server-side total recompute on manual booking.** `bookings/manual/route.ts:175` — recompute nights × room price + extras server-side as the widget path does; reject/clamp client `total` drift. Host-only path, so low risk.
4. **B-9 — audit + throttle on `admin/issue-magic-link`.** Add an `audit_logs` row + rate limit (reuse the existing limiter helpers).
5. **A-8 — delete dead `src/lib/supabase/middleware.ts`** + add a test asserting every `api/**` route outside the `PUBLIC_API_PATHS` allowlist authenticates (route-file scan test).

## Wave 3 — #426: enforce CSP (gated, staging-first)

1. **Telemetry review first (gate — do NOT flip blind).** Query Sentry for `CSP violation` messages since Report-Only shipped, grouped by `csp_page` / `csp_directive` / `csp_blocked_uri`. Cover manager, guest widget/stay portal, and marketing surfaces. Any unexpected inline-script violation gets fixed (nonce plumbed) before proceeding. Pay attention to Next.js hydration inline scripts, Stripe.js, PostHog, Vercel Live.
2. **Flip on staging** — in `src/proxy.ts`, promote the nonce CSP from `Content-Security-Policy-Report-Only` to enforced (drop `unsafe-inline` from `script-src`; keep Report-Only running in parallel for a soak if useful). Click through every surface on staging (login/OTP, booking widget end-to-end incl. Stripe checkout, stay portal wizard, manager dashboard incl. inbox realtime, marketing pages).
3. **Soak** staging ≥ a few days watching `/api/csp-report` + Sentry for new violations and white-screens.
4. **Promote** and watch Sentry for 24-48h. Rollback = revert the header swap (one-line-ish, instant).

## Wave 4 — #429 medium backlog (pick up per-item after Waves 1-3)

Value/effort order: **D-9** (`/h/[handle]` `cache()` + ISR) → **D-12** (column projection on hot lists + `next/image` on guest LCP) → **D-10** (calendar date-window endpoint — also fixes the some-bookings-never-render bug, arguably promote it) → **D-11** (concierge prompt-cache prefix restructure) → **E-10** (`withApiHandler` unified error shape) → **B-7** (magic-byte sniff on uploads) → **B-10** (iCal DNS-rebinding pin) → **B-6** (validation caps) → **A-7** (HMAC token on guest cancel/refund) → **C-11**, **E-9**, **E-11**, **E-8**, **B-11**, **A-6**. None launch-gating; re-triage after each wave.

## Decisions & ops (not code — unblock in parallel)

- **Decision memo for Giuseppe** covering both open calls, with recommendations:
  - **#427 rate limiter**: recommend keep fail-open + add a short-window in-memory fallback limiter (per-instance LRU) so a Redis blip degrades to per-instance limiting instead of no limiting — middle ground the issue itself hints at.
  - **#430 AI failover**: recommend (a) accept graceful degradation for now (verified safe: concierge degrades friendly, manager tools 503 cleanly); revisit post-launch if an Anthropic outage actually bites. (b)/(c) cost real money/complexity for a pre-public product.
- **#428 DR rehearsal**: schedule a PITR restore to a scratch Supabase project; measure real RPO/RTO; update `docs/runbooks/disaster-recovery-and-incidents.md`; note gaps (storage buckets, auth config, env vars aren't covered by PITR). Needs Supabase infra access — can run any time, independent.

## Deferred — #425 marketing CDN caching

Zero public traffic today (coming-soon). When picked up (pre-public-launch), take **Option 2** (route-group split: `app/(marketing)/layout.tsx` static `lang="en"`, `app/(app)/layout.tsx` dynamic host-locale) — Option 1 regresses the M1-003 a11y fix. High blast radius: validate the full render tree + confirm marketing actually goes static (`next build` output shows ○/ISR, no other dynamic API in the tree).

## Cross-cutting process rules

- One PR per item; tests with every behavioural change; `docs/architecture.html` updated for any new route/endpoint.
- Migrations: next free number, idempotent, staging-first, parity-check prod before promote.
- Update issue #429's checklist as items land (tick D-8 and D-14 now — both already shipped).
