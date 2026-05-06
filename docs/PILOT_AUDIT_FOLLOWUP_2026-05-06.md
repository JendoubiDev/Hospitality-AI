# Bedly Pilot Audit — Follow-up (2026-05-06)

Companion to `docs/PILOT_SYSTEM_AUDIT_2026-05-06.md` (Ali, in PR #161). This
doc records the deep system review conducted same day, the fixes shipped in
this PR, and the issues deferred — with reproduction notes and recommended
fix paths so they can be picked up cleanly later.

## What this PR ships

| File | Change |
|---|---|
| `src/lib/supabase/get-property-id.ts` | `getOwnedPropertyIds` unions owned + active team memberships; `getPropertyId` team_members lookup uses `.limit(1).maybeSingle()` |
| `src/components/manager/Sidebar.tsx` | Updated stale comment that contradicted the post-#161 behaviour |
| `src/app/api/health/route.ts` | Expanded checks (stripe, anthropic, twilio, slack, vapid, supabase, upstash, cron, guide_token); added `version` field |

## Verified findings — fixed in this PR

### 1. Aggregate APIs returned empty for collaborators (P0)

`src/lib/supabase/get-property-id.ts:106` shipped a helper named
`getOwnedPropertyIds` that filtered only on `properties.owner_user_id`. Eight
routes use it as the source of truth for "which properties this user can
see":

- `/api/tasks`
- `/api/agreements/download`
- `/api/bookings-list`
- `/api/conversations`
- `/api/rooms`
- `/api/stats`
- `/api/guests`
- `src/lib/actions/rooms.ts`

A team-member who isn't the property owner authenticates fine, passes the
middleware property check (which already covers `team_members`), then hits
any aggregate endpoint and gets `[]`. No error, no redirect — just a hollow
dashboard.

The fix unions `properties.owner_user_id = userId` with
`team_members.auth_user_id = userId AND active = true`. The function name was
intentionally preserved to avoid touching all eight callers in this PR;
renaming to `getAccessiblePropertyIds` is a clean follow-up.

### 2. `getPropertyId` `.single()` crashes on multi-membership (P1)

A collaborator added to two properties triggered `PGRST116` ("multiple rows
returned") on `getPropertyId()`. Switched to `.limit(1).maybeSingle()`. The
existing cookie-based `bedly-active-property` selection further down the
function continues to handle disambiguation when the user explicitly picks a
property.

### 3. Stale comment in `Sidebar.tsx` (P1)

PR #161 made the "Properties" link unconditional in the user menu, but the
comment block above the menu items still described the previous
`has("multi_property")` gate. Updated to reflect current behaviour and the
upstream `FeatureGate` on the page itself.

### 4. Health endpoint too shallow (P1)

`/api/health` checked only `api`, `database`, and `RESEND_API_KEY` presence.
Now reports per-service env presence (`stripe`, `stripe_connect`,
`anthropic`, `twilio`, `slack`, `vapid`, `supabase`, `upstash`, `cron`,
`guide_token`) plus the deployed commit SHA. `upstash` is reported as a soft
status (it doesn't fail the overall check) because rate limits fall back to
in-memory when it's absent, so the app still serves traffic.

A useful side-effect: production currently has `VAPID_PRI_KEY` set instead
of `VAPID_PRIVATE_KEY` (the name `src/lib/push/server.ts` actually reads).
Until that env var is renamed, `/api/health` will report
`vapid: "error"`, surfacing the broken push pipeline that was previously
silent.

## Deferred — needs separate work

### A. Direct-Charges Stripe payments have no webhook handler (P0)

When a host has completed Stripe Connect onboarding,
`src/app/api/stripe/checkout/route.ts:285-287` creates the Checkout Session
on the connected account using the `stripeAccount` request option. The
resulting `checkout.session.completed` event then fires on the connected
account and Stripe routes it to `/api/stripe/connect/webhook`.

`src/app/api/stripe/connect/webhook/route.ts` currently handles only:

- `account.updated`
- `charge.refunded`
- `charge.refund.updated`

There is no `case "checkout.session.completed"`. Direct-charge bookings
therefore never transition from `pending` to `confirmed` automatically, and
no payment row is recorded. The booking shows up in the dashboard with
`status = pending` and the host has no way to reconcile without a manual
re-fetch from Stripe.

**Why not fixed here**: the fix needs an end-to-end Stripe live-mode test
with a real connected account. Doing it inline in this PR (which covers
unrelated read-path bugs) would block the merge on Stripe testing. Track in
its own PR.

**Fix sketch**:

1. Add `case "checkout.session.completed"` to the Connect webhook switch.
2. Re-use the same booking-update logic from the main webhook
   (`src/app/api/stripe/webhook/route.ts:105`), passing the connected
   account context where Stripe API calls retrieve linked objects:
   `stripe.paymentIntents.retrieve(id, { stripeAccount: event.account })`.
3. Promote shared logic into `src/lib/stripe/webhook-handlers.ts` so the
   two webhook entrypoints stay in sync.
4. Test matrix:
   - Platform-charge flow (host without Connect) → main webhook only
   - Direct-charge flow (host with Connect) → connect webhook only
   - Refund on each → existing handlers
   - Replay each event → idempotency holds (see deferred B)

### B. Connect webhook idempotency is weaker than main (P1)

Main webhook (`src/app/api/stripe/webhook/route.ts:55`) does:

```sql
INSERT INTO stripe_webhook_logs (event_id, ...) VALUES (...);
-- catch 23505 unique violation → already processed
```

Connect webhook (`src/app/api/stripe/connect/webhook/route.ts`) does:

```sql
SELECT FROM stripe_webhook_logs WHERE event_id = $1;
-- if found → already processed
INSERT ...
```

The select-then-insert window is small but real. Two concurrent retries of
the same event can both pass the SELECT and both INSERT, only one of which
fails on the unique constraint. Better to align with the main webhook's
atomic INSERT-first pattern.

**Bundle this with A** — the merge of the two webhook handler files into
shared logic naturally fixes both at once.

### C. Push notifications silently fail in production (P0)

`src/lib/push/server.ts:15` reads `process.env.VAPID_PRIVATE_KEY`. The
Vercel Production env var is named `VAPID_PRI_KEY` (added in this same
session by the agent). `configure()` silently returns `false`, every
`sendPushToUser()` call returns `{ sent: 0, removed: 0 }` without logging an
error.

**Fix path** — Vercel-only, no deploy:

```sh
# Generate a fresh keypair (or pull current via dashboard if accessible)
npx -y web-push generate-vapid-keys --json
# Delete the misnamed var
vercel env rm VAPID_PRI_KEY production --scope design-forward
# Add under the correct name
echo -n "<private>" | vercel env add VAPID_PRIVATE_KEY production --scope design-forward
```

Once renamed, redeploy → `/api/health` reports `vapid: "ok"` →
`sendPushToUser` actually sends. Existing client subscriptions (none yet
registered for the pilot) become invalid only if the keypair was rotated;
the safest path is to keep the same key and just rename the var.

### D. `NEXT_PUBLIC_COMING_SOON=false` is misleading (P2)

`src/middleware.ts:30` strict-checks `!== "0"`. Setting the var to `"false"`
makes the gate stay ON (correct, by accident). Anyone reading env vars will
read it as "gate off" and waste time debugging. Per the file's own comment,
the documented contract is "no var → ON, value `"0"` → OFF, anything else →
ON".

**Fix**: delete the var from Production. Set it to `"0"` only on launch day
(1 June 2026).

```sh
vercel env rm NEXT_PUBLIC_COMING_SOON production --scope design-forward
```

### E. OTP rate-limit defaults too tight for pilot demo (P0)

`src/app/api/auth/send-otp/route.ts:13-14` defaults to 30 IP/hour + 15
email/hour. Real demo flows blow past this. PR #161 raises code defaults
globally — the right move is per-environment env vars instead, so production
policy decouples from default code:

```sh
echo -n "300" | vercel env add OTP_IP_LIMIT_PER_HOUR production --scope design-forward
echo -n "50" | vercel env add OTP_EMAIL_LIMIT_PER_HOUR production --scope design-forward
```

Note that Supabase Auth itself enforces an internal per-email throttle on
top of these. The audit doc covers the symptom in detail.

### F. Upstash Redis not provisioned (P0)

`src/lib/rate-limit.ts:71` warns at runtime and falls back to in-memory.
Every Vercel instance gets its own counter — under any traffic spike, real
limits are N× higher than configured. With multiple cold-start instances,
the limits are effectively non-existent.

**Fix path** — needs user action:

1. Sign up at upstash.com → create a Redis DB in `eu-west-1` (closest to
   Frankfurt Supabase).
2. From the REST API tab, copy `URL` and `TOKEN`.
3. Set in Vercel:

```sh
echo -n "<url>" | vercel env add UPSTASH_REDIS_REST_URL production --scope design-forward
echo -n "<token>" | vercel env add UPSTASH_REDIS_REST_TOKEN production --scope design-forward
```

Free tier supports 10k commands/day, more than enough for the pilot.

### G. `getOwnedPropertyIds` rename (P2)

After this PR, the function returns owned + member-accessible IDs but is
still named "owned". A simple rename to `getAccessiblePropertyIds` plus
updates to the eight call-sites would land cleanly in a small follow-up PR.
Skipped here to keep the diff focused.

### H. Legacy `/api/onboarding` (P1)

Emails generated passwords, links to a dead `/manager/login`, only writes
`settings.owner_user_id` (not the column). Decision pending: delete the
route, or feature-flag it off. Today nothing in the UI links to it, but it's
still routable from a stored URL.

### I. Multi-room booking partial-state (P1)

`src/lib/actions/booking.ts` (and the widget that wraps it) creates multiple
bookings via `Promise.all`. If one succeeds and another fails, the guest
sees an error but the partially-created booking still exists. Out of scope
here — the pilot only books one room at a time.

### J. Deeper readiness endpoint (P2)

The expanded `/api/health` is still a "configuration check", not a true
readiness probe. A `/api/readiness` route should ping Stripe (`/v1/balance`
HEAD), Anthropic (`/v1/messages` HEAD with no body), and a Supabase Auth
admin call. Each call needs a 1-2s timeout so a single slow downstream
doesn't cascade to the load balancer. Worth doing before public launch.

## Issues that block 1 June 2026 launch

- **A** — Direct-Charges webhook handler. Without this, every paid booking
  via Stripe Connect stays `pending`. Hard blocker.
- **C** — VAPID env rename. Without this, push notifications never deliver.
- **F** — Upstash provisioning. Without this, all rate limits are
  effectively suggestions. Soft blocker — depends on traffic.
- **D + E** — Coming-soon var cleanup + OTP env vars. Cosmetic / pilot
  comfort but easy.

## What to do next

1. Land this PR (`fix/pilot-followup-fixes`).
2. Have Ali re-spin PR #161 with the two P0 blockers I flagged in DM.
3. Open a single PR for items A + B (Direct-Charges webhook + idempotency
   alignment) — Stripe-test in staging Stripe sandbox before merging.
4. Run the Vercel env cleanup commands listed in C / D / E above.
5. Provision Upstash and add F's env vars.
6. After all four merge: full E2E pilot dry-run with a fresh test owner
   account — booking, payment confirmation, push, OTP, multi-property
   switch, collaborator login.
