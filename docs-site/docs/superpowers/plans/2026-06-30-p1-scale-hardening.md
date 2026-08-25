# P1 — Scale-Hardening (post-launch, first ~30 days)

**Source:** Independent Architectural Review (`Bedly-Architectural-Review-2026-06-30.pdf`, `main @ 0401c8a3`).
**Status:** planning — separate workstream. **Phase 0 (launch blockers) is complete and in production.**
**Gate this unblocks:** scaling beyond ~a few dozen → low-hundreds of tenants. P1 is **not** launch-gating; it removes the scaling ceilings and hardens financial/ops edges before broad growth.

> Severity/effort/confidence and `file:line` evidence are in the audit, §§4–8. Finding IDs below map 1:1 to the audit's Consolidated Risk Register (§9).

---

## Sequencing (recommended)

1. **WS1 (async/queue) first** — it's the single largest effort (L) and the actual scaling ceiling; everything else can grow only as far as the cron model allows.
2. **WS2 (ops/DR) in parallel** — must be done *before* real growth, low code.
3. **WS3 (payment edges)** and **WS4 (perf hot-paths)** in parallel — mostly S/M, independent.
4. **WS5 (security-medium + resilience)** interleaved — independent S/M items.

**"Ready to grow past a few dozen tenants" = WS1 (E-1) shipped + WS2 (E-3 tested DR runbook).** The rest improves margins/UX/robustness but doesn't gate scale.

---

## WS1 — Async / background work (the scaling ceiling)  · effort L

The 12 cron jobs each scan all-tenant rows in one invocation, no queue, no per-item retry/dead-letter, no backpressure; already hit Vercel's 300s wall at ~65 hosts and was worked around (BATCH_SIZE), not solved.

- **E-1 — cron → queue.** Introduce a real job queue (Upstash QStash — already a dependency — or Vercel Queues / pg-boss). Crons become **enqueuers** that page through due rows (cursor pagination) and push one message per work-item; a worker handles each with per-item retry + exponential backoff + dead-letter. Add `AbortSignal.timeout` + a concurrency cap to the SOAP (`access-info-send`) and iCal (`ical/import`) fan-outs. Long-term: event-driven enqueue (schedule the balance charge at booking time for its `due_at`, not a daily full scan). **Start with:** `charge-balances`, `access-info-send`, `ical/import`.
- **E-2 — transactional outbox.** `sendBookingConfirmation` is awaited on the booking request path inside a `try/catch{}` with no retry — a Resend outage silently loses the confirmation (which may carry the verification magic-link). Record send-intent in the booking transaction (`notification_delivery_logs` already exists), dispatch + retry asynchronously, and stop awaiting email on the request path.

**Acceptance:** a single cron fire is bounded (cursor-paginated); a failed item retries independently and lands in a dead-letter after N attempts; no booking request blocks on email; a forced Resend outage loses zero confirmations (they retry).

---

## WS2 — Operability & disaster recovery  · effort M

- **E-3 — tested DR runbook.** Single region (Vercel `fra1` + Supabase `eu-central-1`), no read replicas, no failover, **no backup/restore runbook anywhere, never rehearsed**. Document + **test** a backup-restore runbook; confirm Supabase PITR; capture real RPO/RTO; add `/api/readiness` (deep probe, distinct from the liveness `/api/health`) for the deploy gate; front static/widget assets via CDN for non-EU latency. (Multi-region DB is a later, post-PMF investment; the **tested runbook** is the launch-relevant item. EU-only residency stays — correct for GDPR.)
- **E-7 — correlation IDs + incident runbook.** No request/trace ID across the 155 routes; diagnosing a stuck booking is a manual cross-table join. Generate a correlation ID in middleware → attach to Sentry + every structured log + outbound metadata; standardize on `booking_ref`; write a "stuck booking / failed charge / failed compliance" runbook + a couple of synthetic alerts.

**Acceptance:** a documented runbook with a *rehearsed* restore + measured RPO/RTO; `/api/readiness` gates deploys; one correlation ID ties a booking's logs across Sentry + the `*_logs` tables.

---

## WS3 — Payment-edge hardening  · effort S–M

(C-1 double-charge and C-9 rounding are already fixed in Phase 0.)

- **C-4 — refund idempotency + lock.** `stripe/refund` + `booking/cancel` call `refunds.create` with no idempotency key and no row lock → two concurrent partial refunds can each fit under the captured amount and over-refund (loss on the host). Add an `idempotencyKey` on `booking_id`+amount and/or claim the payment row first.
- **C-5 — unified refund accounting.** Only `reconcile-stripe` writes negative `kind='refund'` rows; the primary refund/cancel routes just flip a status → `SUM(payments.amount)` overstates net revenue/P&L and the "remaining refundable" guard is wrong. Make all three refund paths write a negative `kind='refund'` row (idempotent via the unique index) and compute already-refunded from those rows.
- **C-6 — webhook stale-reclaim.** A duplicate event with `status='processing'` returns 200 with no TTL; if the function crashed mid-handler the row is stuck forever and Stripe stops retrying → a paid booking can stay `pending`. Treat `processing` rows older than N minutes as reclaimable; alert on rows older than the function timeout.
- **C-7 — idempotent deposit increment.** `process-checkout-session` sets `paid = (paid||0) + amountPaid`; on the webhook error-reclaim path it can run twice → `paid = 2×deposit`. Set `paid` from authoritative payment rows, or guard the increment on payment-row non-existence.
- **C-8 — abandoned-pending sweep.** A pay-now booking that abandons Stripe Checkout is freed only by `checkout.session.expired`; if that's lost (see C-6) the room is held indefinitely with zero money down (the overlap constraint counts `pending`). Add a sweep that cancels `pending` bookings older than a TTL with no completed payment (cross-checking Stripe session status first).

**Acceptance:** concurrent partial refunds can't over-refund; P&L/net-revenue reconciles from `kind='refund'` rows; no webhook event is permanently dropped; deposit `paid` never double-counts; abandoned holds free automatically.

---

## WS4 — Performance hot-paths  · effort S–M

(D-1 bundle and D-5 home KPIs are already fixed in Phase 0; E-5 partially.)

- **D-2 — middleware auth + dynamic marketing.** Middleware runs `getUser()` on nearly every request and the root layout `await headers()` taints every non-static route → all marketing/locale pages render per-request in `fra1` (no edge cache). Early-return middleware auth for non-`/manager` paths; derive `<html lang>` from the URL (not `headers()`) so marketing prerenders + CDN-caches; collapse to one auth resolution per request.
- **D-3 — inbox.** `/api/conversations` selects ALL messages with `select('*')`, no limit/pagination, then blocks on up to 2×N Sonnet translation calls before responding. Paginate/limit; move translation off the read path (translate on insert or lazily); switch to Haiku; add `maxDuration`; select explicit columns.
- **D-4 — guests/search full scans.** `/api/guests` and `/api/search` fetch ALL bookings then filter/paginate in JS (unbounded `.in()` lists) — seconds at ~5k bookings/host. Replace with a server-side join/RPC paginating via an `EXISTS/IN` subquery.
- **D-6 — stream the concierge.** The guest concierge awaits the full `generateText` before returning JSON (2–6 s of blank). Convert to `streamText` + `toTextStreamResponse()` (the manager assistant already streams).
- **D-7…D-14, C-11** (long-tail): async language detection on send; cache `/api/rooms` + the `/h/[handle]` hub; date-windowed calendar endpoint; column projection + `next/image`; batched reminder emails; drop the duplicate `bookings` index. → P2.

**Acceptance:** marketing/guest pages CDN-cached (no per-request `getUser`); inbox + guests + search stay sub-200ms at 1k–10k rows/host; concierge first-token < 1s.

---

## WS5 — Security-medium & resilience  · effort S–M

(A-1/A-2/A-3/A-4 and B-1 are already fixed in Phase 0; E-5 partially via dashboard.)

- **B-2 — enforce nonce CSP.** The enforced CSP still allows `script-src 'unsafe-inline'`; the hardened nonce/`strict-dynamic` policy ships only as Report-Only. Graduate it to enforced and drop `unsafe-inline` (the `x-nonce` plumbing already exists).
- **B-3 — `/api/availability` hardening.** Unauthenticated, unthrottled, admin-client DB amplification (per-day price loop up to ~92 days × rooms). Add a per-IP rate limit (it's in `PUBLIC_API_PATHS`, so it must self-throttle), validate `propertyId` as a UUID, lengthen SWR.
- **B-5 — rate-limit coverage + fail-closed.** Only 52/155 routes are limited; `listing-generator` has none (and bypasses the provider manager → not usage-logged); the rate-limiter falls back to per-instance memory on Upstash error and only *logs* → an Upstash outage silently disables all limits incl. OTP lockout. Add limiters to the gaps; route `listing-generator` through the provider manager; **alert hard** (not just log) if Upstash is unset in prod; **fail closed** for OTP/verify.
- **E-5 — finish tenant-scope safe-by-default.** The `?property_id` explicit-param fix is per-route, not in the shared helper; `dashboard` is done, but make the explicit param the *only* contract (one wrapper; cookie-only unreachable by omission) and collapse the two divergent resolvers (`getScopedPropertyIds` vs `getPropertyId`).
- **E-6 — real AI failover.** The provider-manager "fallback" throws; an Anthropic outage hard-fails concierge/ai-reply/translation/listing-generator/review-response/pricing. Wire a second provider (or Vercel AI Gateway), or make every caller degrade like `extract-document-fields` does.
- **E-4 — realtime reconnect.** `useRealtimeChannel` subscribes with no status callback / no re-subscribe → on a dropped socket the inbox silently stops updating. Handle `CHANNEL_ERROR/TIMED_OUT/CLOSED`, re-subscribe with backoff + a catch-up fetch; add a low-frequency polling fallback for the unread badge. (Also the prerequisite for secure guest realtime chat — currently inert since A-2 made the anon messages policy explicit-deny.)
- **A-5 — selfie endpoint ownership.** `.../guests/[guestId]/selfie/signed-url` uses bare `requireAuth()` while its passport sibling uses `requireOwner` → a collaborator can pull biometric selfie URLs. Add `requireOwner: true`.
- **B-4 — CSV import tenant-scope.** `/api/import` writes unvalidated bulk rows via the admin client with a global-by-email guest match → a host's CSV can overwrite another tenant's guest row. Add a Zod schema with caps; scope the guest lookup/write to the importing owner.

**Acceptance:** enforced nonce CSP (no `unsafe-inline`); every public route throttled + fails closed on limiter outage; tenant scope can't be bypassed by omission; an AI-provider outage degrades gracefully; realtime self-heals; selfie URLs owner-only; CSV import can't cross tenants.

---

## Out of scope here (P2 long-tail)
A-6/A-7/A-8, B-6…B-11, C-10/C-11, D-7…D-14, E-8/E-9/E-10/E-11 — validation caps, magic-byte sniffing, check-in photos → private bucket, audit-log the magic-link route, SSRF IP-pinning, server-side blog sanitization, async lang-detect, caching, duplicate-index drop, fragmented API error shape, etc. Track separately; none are scale- or launch-gating.

## Tracking
GitHub epic: **P1 — Scale-Hardening** (checklist by workstream, links each item to its audit finding ID).
