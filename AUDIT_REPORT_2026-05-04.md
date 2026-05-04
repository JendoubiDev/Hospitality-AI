# Bedly — Audit Report 4 May 2026

Day-of-pilot prep. All fixes shipped to staging on `main` and now promoted to production.

## Bug fixes — what & why

### Booking widget
- **Payment-gate false negative on link errors** (PR #143)
  Widget was showing *"not accepting bookings"* when `/api/property/public` failed (404 / 500), making hosts think their Stripe was broken when the URL was just wrong. Now it differentiates loading / ready / unavailable / not_accepting and shows a dedicated *"Booking link unavailable"* screen with i18n EN/IT/DE/FR.

- **Pricing not party-aware** (Model C)
  *"From €X / night"* used to quote the cheapest room regardless of how many adults / children. Now the widget computes a party-aware lowest price using a tiered calculator (`base_guests` + `extra_adult_fee` + `child_fee` + `child_free_under_age`), and the room cards reflect the actual price for the current party size.

### Booking detail (manager dashboard)
- **ID document preview broken** — images stored as `application/octet-stream` rendered as broken-image placeholders. Now we sniff the byte signature (PDF / JPEG / PNG) instead of trusting the data URL prefix and fall through to a Download-only state if bytes aren't recognised.
- **Verify-link state didn't survive refresh** — the *"Link sent"* badge lived behind a session-only flag. Now derived from the `guest_documents` row's existence so the UI stays accurate after reload.
- **Filename collisions on download** — front/back both called `document.pdf`. Now `{guest}-{numero}-front.pdf`.
- **No copy-to-clipboard on doc number** — added (Alloggiati Web prep).

### Verification flow
- **Token-state errors silent** (PR #145, Ali)
  `/api/verify/[token]/context` now upfront-rejects expired (410) / already-verified (409) / invalid (404) tokens and the verify page renders a clear *"Verification link unavailable"* state. Manager *"Resend"* now rotates the token if the old one expired so we never email a dead link.

### Notifications bell
- **Cancellations silent** — guest cancelled, host saw no badge. The bell only watched `INSERT` on bookings; `UPDATE` events (status flips) were dropped. Now we listen to UPDATEs and the GET endpoint surfaces cancellations from the last 24h.
- **Coverage was thin** — added live + polled notifications for: payment received, refund issued, ID verification submitted (awaiting host review), bank-transfer pending, today's check-outs. Realtime channel now subscribes to bookings INSERT/UPDATE, payments INSERT, and guest_documents UPDATE. All listeners idempotent on id (no duplicates on rerender).
- **Badge didn't auto-clear** — opening the popover now marks all visible items as seen and persists the IDs to localStorage so the count stays accurate across reloads.

### Settings & layout
- **Inconsistent page headers** across manager + settings (some had icon, some didn't, sizes drifted). Locked down a single `<PageHeader icon title subtitle? trailing?>` component (24px bold + 16px muted-foreground + 22px primary icon) and applied it to every page — Home, Bookings, Calendar, Rooms, Guests, Extras, Tasks, Stats, Reviews, Security, plus all settings pages. AI assistant + Inbox kept their chat-style layouts.
- **Duplicate inner headers** in Team / Notifications / Import dropped after the global header rolled out.
- **Plan picker UX rewrite** (`/manager/settings/billing`)
  Old card mashed *"current plan + Modifica piano + Upgrade Business"* into one ambiguous block. Replaced with 3 plan cards (Free / Pro / Business) governed by a single Monthly / Annual toggle, contextual CTAs per card (Active / Switch to monthly|annual / Upgrade / Downgrade), and a separate *Manage Subscription* section.

### Stripe billing
- **Yearly billing was unreachable** — `/api/stripe/subscribe` already accepted `billing: "annual"` (17% discount baked in) but the dashboard hardcoded `monthly`. Now exposed via the toggle.
- **Plan-switch dead-ended in portal** — *"Switch to annual"* / *"Upgrade Business"* opened the generic Stripe portal which by default hides plan-switching behind a Dashboard config toggle. The user landed on a page with only Cancel + Update card, no apparent path to switch. Now we open the portal with `flow_data: { type: "subscription_update_confirm" }` pre-scoped to the target price → Stripe drops the user directly on the *"Confirm new price"* step.
- **Refunds not auto-propagating** (Ali, in-flight on Connect webhook) — until merged, `/api/bookings/[ref]/reconcile-stripe` is a manual backstop that reads Stripe and syncs `payments` rows.

### Tasks
- **New-task dialog showed toast text as button label** — *"Attività creata"* (the success toast) was the SUBMIT button. Form looked like the action had already happened. Now uses `tasks.create` / `tasks.update` ("Crea attività" / "Salva modifiche").
- **Assignee was free-text** — replaced with a Select sourced from `/api/team` plus the property owner. Backwards-compatible — column stays a string, legacy values still render.
- **Auto-cleaning task on checkout** — when host hits *Registra partenza*, a `cleaning` task is auto-spawned for the room (idempotent on `booking_id + type`).

### Guest ↔ host chat
- **Guest got "Failed to load messages"** — three stacked bugs:
  1. GET `/api/messages` required auth → 401 for anon. Now splits the path: authed manager filters by property, anon guest must supply a bookingId and the property-scoped anon RLS gates rows.
  2. Migration 041 anon RLS only allowed `confirmed`/`checked-in` bookings → pending bank-transfers and post-cancellation refund threads couldn't load. Migration **050** widens to any non-deleted booking; privacy intact via property scoping + UUID secrecy.
  3. Client sent a placeholder UUID for `propertyId`; route overwrote it but cleaned up.

### Setup wizard
- **Step 5 (Review & launch)** didn't show uploaded photos. Now renders a horizontal scrollable photo strip on each unit/room card so the host can sanity-check before going live.

### Notifications system audit
Bell now covers: new bookings, cancellations, today's check-ins / check-outs, unread messages, overdue/today tasks, recent reviews, **payments**, **refunds**, **verification submissions**, **bank-transfer pending**. Realtime + polled both wired.

## Database changes (this session)

- **046** `payments_kind_refund.sql` — widen kind constraint
- **047** `payments_uniq_stripe_id.sql` — partial unique index for refund idempotency
- **048** `tiered_room_pricing.sql` — Model C columns
- **049** `submit_booking_children_under_age.sql` — RPC arg
- **050** `messages_anon_all_statuses.sql` — relax chat RLS to all booking statuses

All applied to staging Supabase. Production runs against the same project.

## Account hygiene

- Wiped stale `giuseppe.galati84@gmail.com` test account (12 Apr signup, never logged in, zero data tied to it). Account is free for clean re-signup.

## What's still pending

- **PR #128 (Ali)** — security review remediation. Was rebased, then partially merged into main via #143/#145; Connect webhook charge.refunded handler still in flight.
- **Test 5** — Stripe CLI idempotency replay (yet to run).
- **DNS Hostpoint AAAA** — strip IPv6 record blocking SSL (you).
- **Slack webhook rotation** — old URL exposed in chat (you).
- **Sentry → Slack `#pilot-nadia`** wiring (you).

## How to test the production deploy

1. Open https://bedly.io
2. Manager flow → Settings → Billing → toggle Annual + click "Switch to annual" → should land on Stripe confirm step (not generic portal)
3. Cancel a test booking → bell should bump within 2s
4. Open `/chat/{bookingId}` (anonymous) → messages should load + send
5. Tasks → New task → should say "Crea attività" / "Salva modifiche"

If any of the above fails on production but works on staging, ping me — that means an env var or a build-time flag drifted.
