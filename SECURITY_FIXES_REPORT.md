# Bedly — Security & Stability Fix Report

Comprehensive record of every fix landed during the pre-launch audit work and the post-merge hotfix pass. Organised by session; every entry lists the file(s) touched and the concrete change. Commit SHAs reference `origin/main` and the audit branch `final-after-audit-fixes-fully`.

---

## Session A — Pre-launch audit Phase 1-3 (commit `0033d0f`)

### Phase 1 — Multi-tenant RLS restoration

**Motivation:** migration `017_audit_fixes.sql` had silently replaced tenant-scoped RLS policies with `auth.role() = 'authenticated'`, letting any logged-in user read every tenant's bookings, payments, guests, iCal data, and rental agreements. Several tables also shipped `FOR ALL USING (true)`.

- **New migration:** `supabase/migrations/018_rls_isolation_restore.sql`
  - Dropped the 017 policies on `bookings`, `payments`, `guests`, `ical_feeds`, `ical_blocks`, `rental_agreements` and re-created them scoped via `get_my_property_ids()` / `bookings→rooms→property_id`.
  - Replaced open `FOR ALL USING (true)` on `partners`, `website_orders`, `waitlist`, `audit_logs` with explicit deny for `authenticated` + `anon` (service_role bypasses RLS).
  - Re-enabled RLS explicitly on `team_members` (defence-in-depth after 004 missed it).
  - Tightened `messages_*_auth` to `get_my_property_ids()` scoping; left `messages_*_anon USING (true)` intentionally (realtime guest chat dependency — documented follow-up).

### Phase 2 — Property scoping on API routes

Every route below was returning cross-tenant data. All now go through `getPropertyId()` and scope queries via `property_id` or `rooms!inner(property_id)`.

- `src/app/api/search/route.ts` — scope guests/rooms/bookings to current property.
- `src/app/api/conversations/route.ts` (GET/POST/PATCH) — scope messages via booking→property.
- `src/app/api/notifications/route.ts` — scope every sub-query (bookings, messages, check-ins, tasks, reviews).
- `src/app/api/messages/unread/route.ts` — scope unread counter.
- `src/app/api/reviews-list/route.ts` — scope via booking→room→property.
- `src/app/api/ical/blocks/route.ts` — scope via feed→room→property.
- `src/app/api/ical/feeds/route.ts` — replaced the "grab first property" lookup with `getPropertyId()` on GET/POST/DELETE.
- `src/app/api/rooms/route.ts` — removed the `?all=true` path that leaked rooms across properties; public mode requires explicit `propertyId`.

### Phase 3 — Public endpoint lockdown

**Token validation:**
- `src/app/api/agreements/route.ts` — GET now requires `validateGuideToken()`.
- `src/app/api/agreements/accept/route.ts` — same.
- `src/app/api/concierge/route.ts` — require guide-token in body to stop Anthropic spend via booking-ID enumeration.
- `src/app/api/reviews/route.ts`, `src/app/api/review-info/route.ts` — guide-token required; token validation runs **before** rate-limit to kill the 429/401 oracle (Phase 7 refinement).

**Rate limits added** (all via `src/lib/rate-limit.ts`):
- `auth/reset-password` — 5/h per email
- `partners/register` — 5/h per IP
- `waitlist` — 10/h per IP
- `services/order` — 5/h per IP
- `verify` — 10/h per IP
- `booking/cancel-info` — 20/15 min per IP
- `translate` — 30/h per user + input capped at 5000 chars

**PII minimisation:**
- `src/app/api/bookings/status/route.ts` — stripped/masked `guest_name` in public GET.
- `src/app/api/booking/cancel-info/route.ts` — name masked to `"First L."`; email required as second factor.

---

## Session A — Phase 4 functional bugs (same commit `0033d0f`)

- **Booking detail page 404** — `src/app/manager/bookings/[id]/page.tsx` called `.find()` on `{data,total,page,limit}` from `/api/bookings-list`. Added `src/app/api/bookings-list/[id]/route.ts` returning a single booking scoped via `rooms!inner(property_id)` and rewired the page.
- **HTML injection in verification email** — `src/lib/email/verification-link.ts` interpolated raw values. Wrapped every dynamic field with `escapeHtml()`.
- **Stripe extras pricing mismatch** — Stripe charged `price` while UI multiplied by nights. Extracted `calcExtraPrice({price,unit}, nights)` into `src/lib/pricing/extras.ts`; reused in `src/lib/actions/booking.ts` and `src/app/api/stripe/checkout/route.ts`.
- **Stripe webhook `invoice.payment_failed` O(N) scan** — replaced property list-scan with `.eq("stripe_customer_id", customerId)` (column exists via migration 013). Replaced `auth.admin.listUsers()` with direct `getUserById(owner_user_id)`.
- **Setup route missing `owner_user_id`** — `src/app/api/setup/route.ts` now writes the top-level column so `getPropertyId()` takes the indexed path.
- **Property settings save swallowed errors** — `src/app/manager/settings/property/page.tsx` now checks `res.ok` before the success toast.
- **Invalid booking status transitions** — `src/lib/data/bookings.ts` added `VALID_TRANSITIONS` map, rejecting `pending→checked-out`, `cancelled→anything`, etc.

---

## Session A — Phase 5 medium hardening (same commit)

- `src/lib/guide-token.ts` — throws at module load if `GUIDE_TOKEN_SECRET` unset in prod; fixed misleading 48 h comment (actual TTL 14 d).
- `src/middleware.ts` — absent Origin treated as suspicious for mutating methods on `/api/*`; require Origin OR same-origin Referer. Added nonce-based CSP (later reverted by `5beac0e`; tracked as follow-up).
- `next.config.ts` — full security header set (HSTS, Permissions-Policy, DNS-Prefetch-Control) applied to `/book/*`; tightened `images.remotePatterns` from `*.supabase.co` to the specific project host.
- `.github/workflows/ci.yml` — dropped `|| true` on `pnpm audit`; build fails on high/critical vulns.
- `src/components/manager/NotificationBell.tsx` — added `aria-label`.
- `sentry.client.config.ts` — tightened phone regex so it doesn't swallow timestamps/UUIDs.
- `public/sw.js` — replaced `Date.now()` cache-key fallback with build-time git SHA.
- `src/components/booking-widget/steps/GuestInfoStep.tsx` — replaced `length > 7` phone validation with a real regex.
- `src/lib/api-error.ts` + bookings-list/guests/stats/team/property routes — Supabase errors wrapped; prod returns generic message, real error logged.

---

## Session A — Phase 7 deep-review remediation (commit `f0f7d3d`)

Findings that survived a second pass:

- **New migration `019_perf_indexes.sql`** — `CREATE INDEX IF NOT EXISTS idx_properties_stripe_customer_id ON properties(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;` (prevents seq-scan on every Stripe invoice webhook).
- **New `src/lib/email/sanitize-from.ts`** — `safeFromName(name)` strips CR/LF, `\`, `"`, `<>`, truncates to 64, falls back to `"Bedly"`.
  - Applied to `src/lib/email/review-request.ts`, `verification-link.ts`, `payment-receipt.ts`, `booking-confirmation.ts`.
- **Token-before-ratelimit ordering** — swapped in `src/app/api/review-info/route.ts` and `src/app/api/reviews/route.ts` (GET + POST) to eliminate timing oracles distinguishing valid-but-throttled endpoints from invalid tokens.

False positives explicitly **not** touched (documented to prevent re-raising):
- `getPropertyId()` null-checks (function already throws).
- `encodeURIComponent` on hex token (harmless).
- `ical_blocks` UPDATE policy (no UPDATE usage in app, verified by grep).
- Middleware Referer fallback (modern browsers always send Origin on same-origin POSTs).
- `person/night × guests` multiplier (pre-existing UI+server agreement, fixing one side reopens the Stripe/UI mismatch just closed).

---

## Session A — Phase 8 deeper audit (commit `b280ede`)

- **PII lockdown** — new migration `020_security_and_integrity.sql` dropped anon policies on `guest_documents`, closing a passport/ID document leak. Adjusted upload paths to match tightened policies.
- **SSRF guard** — new `src/lib/utils/safe-fetch-url.ts` exports `assertExternalUrl(raw)`. Blocks non-http(s), RFC1918 (10.x, 172.16-31, 192.168), 127.x, 169.254.x, ::1, `fc/fd` IPv6 ULA, metadata hostnames. Uses `dns.lookup` with `all: true` so split-horizon DNS can't slip past. Applied to `src/app/api/ical/import/route.ts` and `src/app/api/ical/feeds/route.ts` before every outbound `fetch()`.
- **Double-booking race** — same migration added `btree_gist` exclusion constraint:
  ```sql
  ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
    EXCLUDE USING gist (
      room_id WITH =,
      daterange(check_in, check_out, '[)') WITH &&
    ) WHERE (status IN ('pending','confirmed','checked-in'));
  ```
  `src/lib/data/bookings.ts` now catches PG error `23P01` and returns `"Those dates were just booked. Please pick different dates."`.
- **Cross-tenant room delete** — `src/lib/actions/rooms.ts` previously used the admin client with no ownership check. Added `assertRoomBelongsToUser(id)` (calls `getPropertyId()` + admin lookup) and wired it into `updateRoom`, `toggleRoomActive`, `deleteRoom`.
- **DST-safe nights math** — new `src/lib/utils/nights.ts` — `nightsBetween(checkIn, checkOut)` using `Date.UTC()` at day precision to eliminate off-by-one on DST transitions. Replaced ad-hoc `Math.round((ms2-ms1)/86400000)` in `src/lib/actions/booking.ts` and `src/app/api/stripe/checkout/route.ts`.
- **CSPRNG booking refs** — `src/lib/data/bookings.ts` `createBooking` now uses `randomBytes(4).toString("hex").toUpperCase()` (2^32 space) instead of `Math.random()` (~9,000 distinguishable values, enabling PII enumeration via `/api/bookings/status`).

---

## Session B — Merge into `main` (commit `b719211`)

Renumbered audit migrations `015-020` → `021-026` to slot after mainline migrations. Preserved:
- Cancellation snapshot design (immutable `cancellation_policy_snapshot` column on bookings).
- Test date bumps (`2026-04-15` → `2030-04-15`) to fix hardcoded-date test failures.
- Small cleanups (jsdom dep, lint fixes).

Two open follow-ups left from the merge:
1. `src/lib/rate-limit.ts` in-memory backing store is per-instance on Vercel serverless — bypassable in seconds. Queued Upstash/Vercel KV swap.
2. `messages_*_anon USING (true)` still open in `018_rls_isolation_restore.sql` (now `024`) because realtime guest chat (`GuestChat.tsx`, `chat/[bookingId]/page.tsx`) depends on anon role. Proper fix is a `guest_send_message` `SECURITY DEFINER` RPC gated by guide-token validation.

---

## Session C — Post-merge signup hotfix (branch `hotfix/signup-regressions`, today)

User reported "signup flow — a lot of things don't work properly" after main shipped new payment features on top of the merge. Diagnosed three root causes, fixed two:

### B1 — Surface setup errors — [src/app/setup/page.tsx](src/app/setup/page.tsx)

`handleCreate` swallowed every error (`catch { /* ignore */ }`). On any 401/403/500 the spinner just flipped off with zero feedback — the #1 cause of the user's "nothing happens" report.

Changes:
- Added `createError` state + destructive `Alert` rendered next to the Go-Live CTA.
- 401 gets dedicated copy ("session expired, sign in again"); all others surface `data.error` or a generic network-error message.
- Button re-enables so the user can retry.

### B3 — Session-propagation race on /setup — [src/app/setup/page.tsx](src/app/setup/page.tsx)

`/api/auth/signup` sets session cookies on its response, but the client immediately `router.push("/setup")`. If the first `auth.getUser()` fires before the browser commits the `Set-Cookie`, the page bounced straight to `/login`.

Changes:
- Replaced the single `getUser()` with a 3-attempt polling loop (400 ms apart) before bouncing to login. Bounded — no user-perceivable delay on the happy path; gives 800 ms headroom on the race.

### B2 — Session-ready guard — [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts)

After `signInWithPassword`, the route blindly returned 200 even if no session landed. Paired with B3's retry, it hid session failures.

Changes:
- Added `supabase.auth.getSession()` re-read; return 500 + clear error if the session didn't land.
- Response now includes `sessionReady: true` as an explicit contract for the client.

### C1 — IBAN leak via booking-ref enumeration — [src/app/api/bookings/bank-transfer-info/route.ts](src/app/api/bookings/bank-transfer-info/route.ts)

New public endpoint (commit `43f87f0`) returned IBAN + account holder + BIC + bank name given only a booking_ref. Booking refs are CSPRNG (2^32 space) but with no rate limit, enumeration to harvest per-property bank details was cheap.

Changes:
- Added `rateLimit("bank-info:<ip>", 10, 15 * 60_000)` at top of GET.
- Required `email` query param and compared to the booking's guest email (second factor), matching the Phase-3 pattern used by `/api/booking/cancel`.
- On email mismatch returns generic 404 (same shape as "not found") to avoid enumeration oracle.

### C2-C4 audits (no changes needed)

- `/api/booking/cancel` — rate-limit runs before DB lookup; email-mismatch returns 404 not 401. OK.
- `/api/bookings/charge-balance` and `/api/bookings/payments` — both gated by `requireAuth()`. OK.
- Cancellation snapshot — only written via `INSERT` in `booking.ts` / `bookings/manual/route.ts`; no UPDATE path. Immutable by construction. OK.

### Verification

- `tsc --noEmit` — clean (2 pre-existing "Cannot find module" errors for `react-markdown` + `twilio`, unchanged).
- `vitest run` — **97/97 tests pass**.

---

## Deferred / still open

| # | Item | Where | Why deferred |
|---|---|---|---|
| 1 | CSP nonce reinstated | `src/middleware.ts:72-79` | Requires threading nonce through every Next.js 16 layout + `<Script nonce>`; scoped separate task. Currently ships with `'unsafe-inline' 'unsafe-eval'`. |
| 2 | Durable rate limiter (Upstash / Vercel KV) | `src/lib/rate-limit.ts` | Post-launch follow-up per `CLAUDE.md`; current in-memory limiter is bypassable on serverless. |
| 3 | Anon messages RLS | `supabase/migrations/024_rls_isolation_restore.sql:141-142` | Needs `guest_send_message` `SECURITY DEFINER` RPC + client refactor of `GuestChat.tsx`. |
| 4 | Stripe webhook deposit + balance reconciliation audit | `src/app/api/stripe/webhook/route.ts` | Read-only audit of the new two-phase deposit flow. |
| 5 | Playwright E2E of signup → setup → first booking | — | Explicitly post-launch per `CLAUDE.md`. |
| 6 | `person/night × guests` multiplier semantics | `src/lib/pricing/extras.ts` + `ReviewStep.tsx` | Pre-existing UI+server agreement; fixing one side reopens the Stripe/UI mismatch. Needs a separate decision + coordinated change. |

---

## Files touched (roll-up)

**New migrations**
- `024_rls_isolation_restore.sql` (was `018`)
- `025_perf_indexes.sql` (was `019`)
- `026_security_and_integrity.sql` (was `020`)

**New library code**
- `src/lib/pricing/extras.ts`
- `src/lib/utils/safe-fetch-url.ts`
- `src/lib/utils/nights.ts`
- `src/lib/email/sanitize-from.ts`
- `src/lib/utils/mask-name.ts`
- `src/app/api/bookings-list/[id]/route.ts`

**Modified — API routes** (~25)
search, conversations, notifications, messages/unread, reviews-list, ical/blocks, ical/feeds, ical/import, rooms, agreements, agreements/accept, reviews, review-info, bookings/status, booking/cancel-info, booking/cancel, auth/reset-password, auth/signup, partners/register, waitlist, services/order, verify, translate, concierge, stripe/checkout, stripe/webhook, setup, bookings/bank-transfer-info

**Modified — lib**
data/bookings.ts, actions/booking.ts, actions/rooms.ts, guide-token.ts, email/verification-link.ts, email/review-request.ts, email/payment-receipt.ts, email/booking-confirmation.ts, api-error.ts, rate-limit.ts (consumer call sites)

**Modified — components / pages**
manager/bookings/[id]/page.tsx, manager/settings/property/page.tsx, components/manager/NotificationBell.tsx, components/booking-widget/steps/GuestInfoStep.tsx, setup/page.tsx

**Modified — infra**
next.config.ts, middleware.ts, .github/workflows/ci.yml, public/sw.js, sentry.client.config.ts

**Total:** ~45 files touched, 6 new files, 3 new migrations, across 4 commits on the audit branch + 1 open branch (`hotfix/signup-regressions`).
