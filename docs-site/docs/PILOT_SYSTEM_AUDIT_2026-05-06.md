# Bedly Pilot System Audit - 2026-05-06

Prepared after the May 6 pilot incident, for the May 7 client re-demo.

## Executive Summary

Production is currently serving the emergency Vercel CLI deployment `dpl_2KWA8VCRBNSAUKHjm8cFn7AePqvQ`, target `production`, state `READY`, aliases `bedly.io` and `www.bedly.io`. The deployed Git metadata points at `bc99886bdb6b0569d227001438a7224a9ec8a9ea`, but Vercel marks it `gitDirty=1`, meaning production includes uncommitted local changes. The most urgent release-process risk is that the OTP hotfix can be reverted by the next normal GitHub production deployment unless it is committed and pushed.

The client-facing failure from the onboarding call was confirmed in Vercel runtime logs: `/api/auth/send-otp` hit Supabase Auth `over_email_send_rate_limit`. The app-level OTP limiter was loosened in the emergency deployment, but Supabase's internal per-email send throttle still exists and cannot be cleared by this app code. For tomorrow's demo, Google sign-in must be the fallback path and the same email address must not be repeatedly used for OTP tests.

The largest systemic risks are environment/config drift, distributed rate limiting missing from production, legacy onboarding logic that no longer matches the current OTP auth model, and Stripe Connect payment confirmation paths that need an end-to-end live/test payment verification before being demonstrated.

## Verified Deployment State

- Vercel project: `booking-system`
- Vercel project ID: `prj_zcAuvSWDkmvTUMruDN2v9TuVrVkW`
- Vercel team: `design-forward`
- Team ID: `team_D3qhJS4gVk8OejoWVl3veROH`
- Current production deployment: `dpl_2KWA8VCRBNSAUKHjm8cFn7AePqvQ`
- Deployment source: CLI
- Target: production
- State: READY
- Region: `iad1`
- Aliases: `bedly.io`, `www.bedly.io`, `booking-system-ochre-two.vercel.app`, `booking-system-design-forward.vercel.app`, `booking-system-alijendoubi-design-forward.vercel.app`
- Git metadata: `bc99886bdb6b0569d227001438a7224a9ec8a9ea`, main, commit message `fix(middleware): whitelist /api/stripe/connect/webhook from CSRF check`
- Vercel metadata: `gitDirty=1`, `actor=codex`, `bundler=turbopack`

Build logs show production compiled successfully, TypeScript completed, and page data collection completed. Warnings remain:

- `UPSTASH_REDIS_REST_URL not set - using in-memory fallback`
- `Environments: .env`
- Next.js lockfile missing SWC dependencies
- `middleware` file convention deprecated in favor of `proxy`
- Sentry `disableLogger` deprecation with Turbopack
- Build scripts ignored by pnpm for Sentry CLI, core-js, protobufjs, sharp, unrs-resolver

## Production Environment Findings

Note: this section reflects the production env snapshot taken during the initial May 6 incident audit. Giuseppe later reported production-scope cleanup for VAPID, coming-soon, and OTP env vars; see "Addendum: Giuseppe PR #162 / Follow-Up Review" below for the latest reported state and verification caveats.

Confirmed production env names include:

- Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `STRIPE_APPLICATION_FEE_BPS`
- Email/SMS/AI: `RESEND_API_KEY`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`, `ANTHROPIC_API_KEY`
- App URLs: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`
- Push-related: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_SUBJECT`, `VAPID_PRI_KEY`
- Other: `GUIDE_TOKEN_SECRET`, `CRON_SECRET`, `GOOGLE_PLACES_API_KEY`, `SLACK_WEBHOOK_URL`, PostHog and Sentry public keys

Confirmed missing or wrong for production:

- `UPSTASH_REDIS_REST_URL` missing.
- `UPSTASH_REDIS_REST_TOKEN` missing.
- `VAPID_PRIVATE_KEY` missing. Production has `VAPID_PRI_KEY`, but code reads `VAPID_PRIVATE_KEY` in `src/lib/push/server.ts`.
- OTP/check-email production overrides are absent: `OTP_IP_LIMIT_PER_HOUR`, `OTP_EMAIL_LIMIT_PER_HOUR`, `CHECK_EMAIL_IP_LIMIT_PER_HOUR`, `CHECK_EMAIL_EMAIL_LIMIT_PER_HOUR`.

Impact:

- Rate limits are per-instance in memory on Vercel, not distributed. This is unsafe and inconsistent for auth, bookings, setup, address search, AI, SMS, uploads, verification, agreements, waitlist, and cron-facing routes.
- Web Push is effectively misconfigured in production because the private VAPID env var name is wrong.
- OTP defaults are controlled by code in production, not env, until production env overrides are added.
- Vercel build detected `.env`; the CLI deployment included local environment context. This should be cleaned up before normalizing the release process.

## Runtime Error Evidence

Vercel production logs from the last 24 hours show repeated `/api/auth/send-otp` errors:

- Supabase Auth returned `status: 429`, code `over_email_send_rate_limit`.
- Message examples included `email rate limit exceeded` and `For security purposes, you can only request this after 8 seconds`.
- Requests returned HTTP 200 to the browser because the app intentionally wraps the failure into a JSON response consumed by the login UI.
- One runtime log also emitted `[rate-limit] UPSTASH_REDIS_REST_URL not set - using in-memory fallback`.

Conclusion: the screenshot from the client call was caused by Supabase's own email OTP throttle, after or alongside app-level throttling. The emergency code change helps app-side limits but does not remove Supabase's limit.

## API Surface Map

The app has 101 Next.js route handlers under `src/app/api`. Major groups:

- Auth: `/api/auth/check-email`, `/api/auth/send-otp`, `/api/auth/verify-otp`, `/api/auth/google/start`, `/api/auth/callback`, `/api/auth/mfa`, `/api/auth/role`, `/api/auth/update-email`
- Setup/onboarding: `/api/setup`, `/api/onboarding`, `/api/demo/create`, `/api/import`, `/api/listing-generator`
- Public booking widget: `/api/property/public`, `/api/rooms`, `/api/extras`, `/api/availability`, `/api/bookings`, `/api/stripe/checkout`, `/api/bookings/pending-*`, `/api/bookings/status`, `/api/bookings/receipt`
- Manager: `/api/property`, `/api/properties`, `/api/properties/switch`, `/api/bookings-list`, `/api/bookings-list/[id]`, `/api/guests`, `/api/stats`, `/api/dashboard`, `/api/tasks`, `/api/team`, `/api/upload`
- Messaging and guest guide: `/api/messages`, `/api/messages/unread`, `/api/conversations`, `/api/guide/[bookingId]`, `/api/concierge`
- Payments: `/api/stripe/connect/create-account`, `/api/stripe/connect/onboarding-link`, `/api/stripe/connect/refresh-status`, `/api/stripe/connect/webhook`, `/api/stripe/webhook`, `/api/stripe/refund`, `/api/stripe/billing`, `/api/stripe/portal`, `/api/stripe/subscribe`, `/api/bookings/charge-balance`, `/api/bookings/[ref]/reconcile-stripe`
- Reviews/documents: `/api/reviews`, `/api/reviews-list`, `/api/review-info`, `/api/review-response`, `/api/review-response`, `/api/agreements`, `/api/agreements/accept`, `/api/agreements/download`, `/api/documents/signed-url`
- Integrations/ops: `/api/health`, `/api/cron/*`, `/api/ical/*`, `/api/address/*`, `/api/push/*`, `/api/verify/phone/*`, `/api/notifications`, `/api/notification-preferences`, `/api/ai-*`, `/api/assistant`, `/api/translate`, `/api/waitlist`

## Critical Flow Map

### 1. Login and Account Creation

Flow:

1. `/login` posts to `/api/auth/check-email`.
2. If account exists, `/api/auth/send-otp` sends Supabase email OTP, then `/login/verify`.
3. If account does not exist, user goes to `/login/name`, then `/api/auth/send-otp` with `fullName`.
4. `/api/auth/verify-otp` verifies OTP and the frontend sends the user to `/manager/home`; middleware redirects no-property users to `/setup`.
5. Google login uses `/api/auth/google/start` and `/api/auth/callback`.

Risks:

- `src/app/api/auth/check-email/route.ts` returns `{ exists: false }` when rate limited. That protects enumeration, but it can send real existing users down the new-account path.
- `src/app/api/auth/send-otp/route.ts` maps any Supabase OTP send error to a rate-limit style response. The UI cannot distinguish app throttle, Supabase throttle, provider outage, or email delivery failure.
- Supabase internal OTP throttle is confirmed live in production.
- Google sign-in is the safest fallback for demos.

### 2. Setup Wizard

Flow:

1. Authenticated no-property users land at `/setup`.
2. `/api/setup` validates `setupSchemaV2`.
3. It creates a property with `owner_user_id` and `settings.owner_user_id`.
4. It inserts rooms and extras with manual cleanup on failure.
5. It sends confirmation email and Slack notification.

Strengths:

- The main setup wizard uses the current ownership model correctly.
- Manual rollback exists for room/extra insert failure.

Risks:

- `/api/setup` is limited to 3 attempts per user per hour. In a demo with retries, this can block setup.
- Setup redirects unauthenticated users to `/login?next=/setup`, while the login OAuth path primarily uses `redirect`; this is inconsistent but usually papered over by middleware.
- Draft saving exists in the client, but the restore path needs a separate UX verification before relying on it.

### 3. Legacy AI Onboarding

Flow:

1. `/api/onboarding` invokes the AI onboarding agent.
2. Agent tools create properties, rooms, extras.
3. The agent creates a Supabase auth user with a generated password.
4. It updates only `properties.settings.owner_user_id`.
5. It emails credentials and links to `/manager/login`.

Risks:

- This path is legacy and does not match the current OTP login model.
- It does not write the `properties.owner_user_id` column.
- It sends passwords by email.
- It links to `/manager/login`, while current auth is `/login`.
- It should not be used in the May 7 demo.

### 4. Manager Dashboard

Flow:

`/manager/home` fetches `/api/bookings-list`, `/api/rooms?all=true`, `/api/tasks`, `/api/messages/unread`, and `/api/property` in parallel from the client.

Risks:

- The old `/api/dashboard` endpoint exists but is not the manager home source of truth.
- Any failed dashboard fetch is caught client-side and can silently degrade into empty/partial cards.
- Multi-property aggregate endpoints commonly use `getOwnedPropertyIds`, which only returns `properties.owner_user_id` rows. Team members can pass middleware but still see empty data in APIs that use that helper.

### 5. Public Booking Widget

Flow:

1. `/book/[propertyId]` loads rooms, extras, public property settings, cancellation policy, and availability.
2. The widget blocks booking if the property has no payment channel.
3. Review step calls `/api/bookings` first, creating a pending booking.
4. Card payment then calls `/api/stripe/checkout`.
5. Stripe webhook confirms the booking after Checkout completion.

Risks:

- `/api/bookings` is limited to 10 bookings per 15 minutes per IP, currently backed by in-memory rate limit in production.
- Multi-room booking uses `Promise.all`; if one room booking succeeds and another fails, partial state can remain.
- Confirmation UI can say "Booking Confirmed" and "Total paid" even for pay-at-property/bank-transfer style flows where the balance is not actually paid.
- The chat link on multi-room confirmation can be malformed because display IDs like `ABC (+1 more)` are reused as URL IDs.
- If a card booking gets a `stripe_checkout_session_id`, `/api/stripe/checkout` returns 409 on retry. A guest who closes Checkout may be unable to restart payment from the same booking unless reconcile/retry UX handles it.

### 6. Stripe and Connect

Flow:

- Checkout uses Stripe Checkout Sessions.
- If `stripe_charges_enabled` and `stripe_account_id` exist, `/api/stripe/checkout` creates the Checkout Session on the connected account via the `stripeAccount` request option.
- Main webhook `/api/stripe/webhook` handles `checkout.session.completed`.
- Connect webhook `/api/stripe/connect/webhook` handles account lifecycle and refunds.
- Reconciliation route stores both `stripe_checkout_session_id` and `stripe_account_id` so direct-charge sessions can be re-fetched.

Risks:

- The main webhook retrieves `paymentIntents.retrieve(session.payment_intent)` without passing `stripeAccount`. For Direct Charges, the PaymentIntent lives on the connected account and normally needs the connected account context.
- The Connect webhook currently handles `account.updated`, `charge.refunded`, and refund updates, but not `checkout.session.completed`.
- This creates a high-risk area: a Connect card payment may succeed in Stripe but fail to update the Bedly booking unless the exact event stream and account context are configured correctly.
- Connect webhook idempotency is select-then-insert, not the stronger atomic insert pattern used by the main webhook.
- Stripe SDK is configured with API version `2026-03-25.dahlia`; local Stripe guidance references `2026-04-22.dahlia`, so the integration is slightly behind current.

Before demoing card payments on a connected host account, run one full test payment and confirm:

1. Stripe Checkout completes.
2. `/api/stripe/webhook` or `/api/stripe/connect/webhook` receives the event.
3. Booking status changes from pending to confirmed.
4. Payment row is inserted/updated.
5. Host notification/email fires or fails harmlessly.

### 7. Messaging, Guide, Notifications

Flow:

- Guest and manager messages go through `/api/messages` and `/api/conversations`.
- Push helper resolves owners using `properties.owner_user_id` and legacy `settings.owner_user_id`.
- Push delivery uses `web-push` and VAPID env vars.

Risks:

- Push cannot be considered working in production until `VAPID_PRIVATE_KEY` is set. Current production has `VAPID_PRI_KEY`.
- Local workspace dependency install is incomplete for `web-push`; `npm ls web-push` returned empty even though `package.json` declares it.
- Manager aggregate APIs may exclude collaborators because of `getOwnedPropertyIds`.

### 8. Health and Observability

Current `/api/health` checks only basic API, database, and Resend-style dependencies. It does not verify:

- Supabase Auth OTP sendability
- Supabase internal rate limits
- Upstash Redis presence
- Stripe API reachability
- Stripe webhook secret validity
- Connect webhook secret validity
- Twilio Verify
- Google Places
- VAPID push configuration
- Slack webhook
- AI provider readiness

For a pilot-stage product, the health endpoint is too shallow to be used as the go/no-go check.

## P0 Must Fix or Avoid Before May 7 Demo

1. Commit and push the emergency OTP hotfix or it can be reverted by the next GitHub production deployment.
2. Add production Upstash env vars or accept that all app rate limits are unreliable and per-instance.
3. Add/correct production `VAPID_PRIVATE_KEY`; do not rely on push notifications until fixed.
4. Do not use the legacy AI onboarding flow in the client demo.
5. Do not demonstrate Stripe Connect card payments until one end-to-end payment confirms booking status in Bedly.
6. Use an owner account for the demo, not a team collaborator account.
7. Avoid multi-room bookings in the demo.
8. Use a fresh email or Google login; do not repeatedly OTP the same address.
9. Normalize release process after the call: production must come from Git commits, not dirty local CLI deploys.

## P1 Fix Soon

1. Make OTP errors explicit: separate app rate limit, Supabase internal throttle, email provider failure, and unknown auth errors.
2. Add production env overrides for OTP and check-email limits so demo policy can be changed without deploys.
3. Replace `getOwnedPropertyIds` with an access helper that includes active team memberships where aggregate APIs are intended for collaborators.
4. Make `/api/setup` more idempotent or increase pilot setup attempts.
5. Make checkout retry safe when a Checkout Session exists but is expired/open/abandoned.
6. Add Connect `checkout.session.completed` handling or prove main webhook receives connected-account Checkout events and passes account context correctly.
7. Expand `/api/health` into a real readiness endpoint.
8. Fix local dependency reproducibility (`web-push` missing locally despite being declared).
9. Patch the Next.js SWC lockfile warning in a clean environment.
10. Remove `.env` from deployment input and rely on Vercel environment variables.

## Local Verification Results

- Vercel production build: passed.
- Vercel runtime logs: fetched; OTP Supabase rate limit confirmed.
- `npm run build`: failed locally. Causes observed: sandboxed `cmd.exe` EPERM during Next lockfile patching, blocked Google Fonts fetch, and unresolved local `web-push`.
- `npm run lint`: timed out after 120 seconds with no completed result.
- Focused Vitest auth test earlier failed to start because Vite worker spawn hit Windows EPERM.

Interpretation: deployed code built successfully on Vercel, but this local workspace is not currently a reproducible verification environment.

## Recommended May 7 Demo Script

1. Use a known owner account that has already logged in successfully.
2. Keep Google sign-in ready as the primary backup.
3. Use one prepared property with one room, one clear availability window, and one payment channel already configured.
4. If Stripe Connect has not been verified end-to-end before the call, demo pay-at-property or bank transfer instead of card.
5. Avoid AI onboarding, team collaborator views, push notification claims, multi-room booking, and repeated OTP testing.
6. Pre-open these URLs in a private window before the call: `/login`, `/manager/home`, `/setup` only if needed, and `/book/<propertyId>`.
7. Run a fresh booking test before the call and confirm the booking appears in manager bookings.

## Addendum: Multi-Property, Business Logic, Security

Added after the focused multi-property/business/security pass.

### Multi-Property Root Cause

The multi-property feature exists, but it is hidden in multiple places:

- `PropertySwitcher` returns `null` unless the active plan has `multi_property` and `/api/properties` returns more than one property.
- `/api/properties` is server-gated by `requireFeature("multi_property")`, so Free/Pro users get 403.
- The desktop user menu previously linked to `/manager/settings/properties` only when `has("multi_property")` was already true.
- The mobile settings tabs did not include `/manager/settings/properties` at all.

This means a user who is not already detected as Business/Enterprise cannot even discover the page from the UI, even though the page has a `FeatureGate` that can show the correct upgrade prompt.

Fix applied:

- Desktop user menu now always shows `My properties`.
- Mobile settings tabs now include `My properties`.
- Additional property creation now writes both `properties.plan` and `properties.settings.plan`.
- Stripe subscription webhook updates now apply subscription plan state to all properties owned by the user, not just the first matching property.

Remaining multi-property risks:

- The switcher itself still hides when the user has only one property. That is okay if the `My properties` navigation is visible.
- Many aggregate APIs use `getOwnedPropertyIds(auth.user.id)`, which intentionally excludes team-member access. Collaborators can pass middleware but see empty multi-property aggregate data.
- Business downgrade enforcement was previously inconsistent because only one property received plan updates. The webhook patch addresses future subscription events, but existing production data may need a one-time backfill.

### Multi-Property Business Rules

Current intended rule:

- Free: 1 property
- Pro: 1 property
- Business: 3 properties
- Enterprise: unlimited

Implementation notes:

- Client feature checks use `settings.plan` from `/api/property`.
- Server `requireFeature` also uses `settings.plan`.
- The top-level `properties.plan` column exists but is not consistently the source of truth.
- Billing endpoints read subscription IDs from `settings`, not top-level Stripe columns.

Recommendation:

- Pick one canonical plan source. Right now `settings.plan` is the real source for UI and feature gates, while `properties.plan` is a partial mirror.
- Add a data consistency job or SQL backfill: for every owner, all owned properties should have the same `settings.plan`, `properties.plan`, and subscription metadata.

### Remaining Business Logic Risks

Payments:

- Direct-charge Stripe Connect payment confirmation still needs an end-to-end test. The main webhook retrieves PaymentIntent without connected-account context.
- Split-payment balance charging is likely wrong for connected-account direct charges: the saved `customer` and `payment_method` can live on the connected account, but the cron creates the off-session PaymentIntent on the platform account with only `on_behalf_of`.
- Checkout retry remains brittle: once `stripe_checkout_session_id` exists, `/api/stripe/checkout` returns 409 instead of reusing or expiring/replacing the session.
- `checkout.session.expired` marks pending bookings cancelled, which is sensible, but any UI path that creates a booking before checkout can still leave visible pending/cancelled clutter.

Booking:

- Multi-room direct booking can partially succeed because the client creates multiple bookings in parallel.
- Public non-Stripe payment endpoints use booking refs as the primary proof of access. Refs are CSPRNG-backed, which helps, but bank-transfer state changes and receipt upload should ideally require a signed guide token.
- Booking status public lookup intentionally masks guest info, but still leaks limited booking existence by ref. This is acceptable only if refs remain unguessable and rate limiting is distributed.

Setup/onboarding:

- `/api/setup` is the correct path and writes `owner_user_id`.
- `/api/onboarding` is legacy, creates password users, only writes `settings.owner_user_id`, and should be disabled or hidden before serious pilots.
- Demo creation is public and rate-limited; it creates password users internally but no longer returns the password. It still returns the generated demo email on POST.

Team:

- Team invitations now create OTP-compatible users, which matches the new auth model.
- Collaborator role is very limited in UI, but helper/API mismatch means collaborators may authenticate yet see empty data in routes that use owner-only aggregation.

Health/ops:

- `/api/health` remains too shallow for pilot readiness.
- Missing Upstash means all app rate limits are unreliable under Vercel multi-instance execution.

### Security Findings

Strengths:

- Middleware enforces Origin/Referer CSRF checks for mutating routes.
- Stripe webhooks verify signatures and main webhook uses atomic idempotency.
- Guide/agreement token flows exist for signed guest actions.
- Booking refs for current booking creation use CSPRNG.
- RLS migrations include owner and team-member property isolation, including `get_my_property_ids()` fixes.

Risks:

- Production is missing distributed Redis rate limiting.
- Production has `.env` detected in Vercel CLI build output, which is poor deployment hygiene.
- CSP currently uses `unsafe-inline`, which is a known security tradeoff.
- Several public routes use the service-role admin client and rely on a booking ref, iCal token, review token, or rate limit as the protection boundary.
- Connect webhook idempotency is weaker than the main webhook.
- Legacy onboarding emails a generated password.
- Push notification private key env is misnamed in production.
- Local verification is not reproducible, so security and business regressions can slip through unless Vercel/GitHub CI catches them.

## Addendum: Deep Static/System Audit Pass

Added after the deeper no-fix pass requested for pilot readiness. This pass did not deploy or change runtime code; it gathered evidence from TypeScript, dependency audit, route inventory, and focused reads of high-risk payment/public/admin paths.

### Commands And Evidence

Checks run:

- `npx.cmd tsc --noEmit --pretty false` fails locally with `src/lib/push/server.ts(1,21): Cannot find module 'web-push'`. The dependency is declared in `package.json` and present in `pnpm-lock.yaml`, but `node_modules/web-push` is missing in the current workspace.
- `npm.cmd audit --json` reports 2 moderate vulnerabilities and 0 high/critical vulnerabilities. The advisory chain is `next@16.2.3 -> postcss@8.4.31`, where `postcss <8.5.10` has an XSS advisory for CSS stringification.
- `npm.cmd ls next postcss` exits with `ELSPROBLEMS`: local dependency state is mixed/invalid under npm, with `pnpm-lock.yaml` and `package-lock.json` both present, extraneous `postcss@8.5.10`, invalid peer ranges around `next`, `vite`, and `vitest`, and no usable npm package-lock entry for `web-push`.
- Public API inventory found many intentionally public endpoints, but several use the Supabase service-role admin client and depend on tokens, booking refs, or rate limits as their protection boundary.

Interpretation:

- The codebase cannot be trusted as "locally green" until dependency installation is normalized. A successful Vercel build may still happen if Vercel uses pnpm correctly, but local TypeScript verification is currently blocked.
- The PostCSS advisory is moderate, not critical, but because it is pulled through Next it should be handled by a controlled Next/PostCSS upgrade rather than blindly applying npm's suggested downgrade.

### Newly Confirmed Security Risks

1. Public booking-ref mutation endpoints are too weak for pilot trust.

- `src/app/api/bookings/pending-method/route.ts` lets any caller with a booking ref set `pending_payment_method`, `payment_due_at`, and `status: "pending"`.
- `src/app/api/bookings/receipt/route.ts` lets any caller with a booking ref upload or replace a bank-transfer receipt path.
- Both have IP rate limits, but production is missing Upstash Redis, so rate limits fall back to per-instance memory.
- Best approach: require the signed guide token or a short-lived payment action token for these guest actions, not just the booking ref.

2. Guest cancellation refund path likely breaks for Stripe Connect Direct Charges.

- `src/app/api/booking/cancel/route.ts` creates refunds with `stripe.refunds.create(...)` but does not pass `{ stripeAccount: booking.stripe_account_id }`.
- `src/app/api/stripe/refund/route.ts` has the same issue for manager-initiated refunds.
- This conflicts with `src/app/api/bookings/[ref]/reconcile-stripe/route.ts`, which correctly retrieves sessions, PaymentIntents, and refunds using `stripeAccount` when the booking was created on a connected account.
- Expected pilot symptom: refunds work for platform/demo payments but fail or silently diverge for real host connected-account payments.

3. Scheduled/manual balance charges are still likely wrong for Connect Direct Charges.

- `src/app/api/cron/charge-balances/route.ts` and `src/app/api/bookings/charge-balance/route.ts` create a platform PaymentIntent with `on_behalf_of` when a connected account exists.
- For Direct Charges checkout sessions, the saved Stripe customer/payment method generally belongs to the connected account context. The follow-up balance charge should likely be created with the same `stripeAccount` context, not only `on_behalf_of`.
- Expected pilot symptom: deposit succeeds, later balance charge fails with missing customer/payment method or cross-account Stripe errors.

4. iCal import deletion uses raw PostgREST filter construction from external UID values.

- `src/app/api/ical/import/route.ts` builds `.not("external_uid", "in", '("uid1","uid2")')` manually from external iCal UIDs.
- External UIDs come from third-party calendar feeds and are not escaped before being embedded in the filter string.
- Risk: malformed or adversarial UID values can break sync deletion logic, and potentially cause broader deletion/filter behavior than intended.
- Best approach: avoid raw filter-string construction for untrusted UID values; fetch existing block IDs and delete stale IDs using validated local IDs.

5. Blog markdown rendering is not sanitized.

- `src/app/blog/[slug]/article-content.tsx` converts markdown to HTML with regex replacement and renders it via `dangerouslySetInnerHTML`.
- It does not HTML-escape markdown content or sanitize generated HTML. A future blog post containing raw HTML, scriptable attributes, or crafted link/image values could execute in visitors' browsers.
- Current content is repo-local and trusted, so this is not a user-input exploit today, but it is a real content-pipeline footgun.
- Best approach: use a real markdown/MDX pipeline with sanitization, or escape all text and strictly validate link/image URLs.

6. `SECURITY DEFINER` booking RPC lacks explicit `search_path`.

- `supabase/migrations/049_submit_booking_children_under_age.sql` defines `submit_booking(...) SECURITY DEFINER` without `SET search_path = public, pg_temp`.
- `get_my_property_ids()` was already hardened this way in migration `051`, which confirms the project recognizes this class of issue.
- Best approach: add a migration to alter/recreate `submit_booking` with an explicit search path.

7. iCal export token exposes guest names and booking refs if leaked.

- `src/app/api/ical/export/route.ts` includes guest name in the event summary and booking ref in the event description.
- Tokens are generated with `randomBytes(24).toString("hex")`, which is strong, but there is no rate limit on export and calendar URLs are commonly copied into third-party systems.
- Best approach: minimize export content by default, provide token rotation, and document that iCal URLs are secrets.

8. Public demo creation remains a cost/spam risk.

- `src/app/api/demo/create/route.ts` is public and creates demo auth/users/data behind a rate limit.
- With missing Upstash, this is only per-instance memory-limited in production.
- Best approach: protect demo creation behind a stronger server-side abuse control before a client-facing pilot, or disable it outside controlled demo domains.

9. Phone verification can be bypassed if Twilio is missing in production.

- `src/app/api/verify/phone/send/route.ts` returns `{ success: true, dev_mode: true }` when Twilio env vars are missing.
- `src/app/api/verify/phone/check/route.ts` accepts code `000000` when Twilio env vars are missing.
- `src/lib/twilio.ts` does not make production missing-Twilio fatal; it returns `null`.
- This is useful in local development, but unsafe for production if phone verification is used as a trust or plan-gated feature.
- Best approach: only allow the `000000` fallback outside production, and make production return `503 Phone verification not configured` if Twilio is absent.

10. Returning-guest phone lookup leaks phone numbers by email.

- `src/app/api/guests/check-verification/route.ts` is public, accepts an email, and returns `known_phone` when a guest row exists.
- It is IP rate-limited, but missing Upstash makes that protection weak in production.
- Expected abuse case: enumerate known guest emails and recover phone numbers.
- Best approach: return only `phone_verified`, or return a masked phone value after a stronger proof such as a booking ref plus signed token.

11. Demo account password is deterministic from the returned email.

- `src/app/api/demo/create/route.ts` creates `email = demo-${demoId}@bedly.demo` and `password = Demo${demoId}!`.
- The route does not return the password anymore, which is good, but it still returns the email on POST and the password can be derived from the visible ID.
- Best approach: generate an unrelated random password with `crypto.randomBytes`, avoid returning predictable credentials, and rely only on the server-set session cookie.

12. Secret scan did not find live keys in deployable source, but stale agent worktrees create noise.

- Focused scans of `src`, `.github`, `docs`, and `supabase` found placeholders/test values only, not live Stripe/Supabase keys.
- A broader workspace scan hits `.claude/worktrees/...` copies containing stale code patterns. These worktrees do not appear in `git ls-files`, but they should remain excluded from deployment packaging, secret scans, and code review scope.

13. Anonymous message RLS is likely overexposed.

- `supabase/migrations/050_messages_anon_all_statuses.sql` recreates `messages_select_anon` with a policy that allows anon select when `messages.property_id` belongs to the message's own booking.
- That condition is true for normal booking-linked messages and does not prove the caller knows the booking ID, has a guide token, or came through the API route.
- Because the Supabase anon key is public by design, a direct Supabase client may be able to read all booking-linked message rows unless another database-level control blocks table access.
- `src/app/api/messages/route.ts` does filter by `bookingId`, but the RLS policy itself is the last line of defense for direct Supabase access.
- Best approach: remove anon direct table policies for `messages` and route guest chat through an API/RPC that validates a signed booking/guide token, or design an RLS policy around a verifiable token claim.

14. Public guest chat can amplify AI/provider cost.

- `src/app/api/messages/route.ts` has no visible IP/user rate limit on public guest message GET/POST.
- Guest POST calls `detectLanguage(...)`, which invokes `aiProviderManager.generateText`.
- Guest GET can call `ensureTranslationsForLocale(...)`, which may translate many messages for the requested locale.
- Expected abuse case: spam a known booking ref/UUID and trigger AI calls or translation writes.
- Best approach: rate-limit public chat by booking + IP, cap translation work per request, and avoid AI calls before authorization is stronger.

### Newly Confirmed Stability And Product Risks

1. Dependency manager drift is a release risk.

- Both `package-lock.json` and `pnpm-lock.yaml` exist.
- `package.json` has pnpm overrides, while many local checks have been run through npm.
- `web-push` exists in pnpm lock but not in current `node_modules`; `package-lock.json` does not show the expected `web-push` entries.
- Best approach: choose the deployment package manager explicitly, regenerate the one true lockfile, delete or ignore the other, and make CI use the same manager.

2. Local build/test verification is currently not reproducible.

- TypeScript fails before reaching deeper type errors because `web-push` is missing locally.
- Previous build checks were also blocked by font/network/sandbox issues.
- Best approach: first fix dependency install state, then run `tsc`, `eslint`, targeted API tests, and a full booking/payment simulation in preview.

3. Public health endpoint is insufficient for pilot readiness.

- `src/app/api/health/route.ts` checks API, database, and Resend only.
- It does not check Supabase Auth OTP health, Redis/rate-limit backing store, Stripe platform key, Stripe Connect webhook secret, guide token secret, cron secret, VAPID key pair alignment, storage buckets, or webhook freshness.
- Best approach: add a non-public readiness endpoint or internal dashboard that verifies every pilot-critical integration without leaking secrets.

4. Collaborator access remains inconsistent across aggregate APIs.

- `getPropertyId()` checks team membership first, but `getOwnedPropertyIds(userId)` returns only properties where the user is owner.
- APIs using `getOwnedPropertyIds` include bookings list, rooms all view, conversations, guests, stats, and tasks.
- Expected symptom: invited staff can authenticate and pass some screens but see empty datasets in aggregate pages.

5. Public availability/property endpoints expose normal widget data by property ID.

- `src/app/api/availability/route.ts`, `src/app/api/property/public/route.ts`, `src/app/api/extras/route.ts`, and cancellation policy endpoints are intentionally public for the booking widget.
- This is acceptable for public inventory, but it means property IDs are bearer identifiers for widget metadata. Do not put private operational details in those public responses.

### Priority Order Before Tomorrow's Pilot

1. Lock down anonymous `messages` RLS or disable direct anon table access for guest chat.
2. Normalize dependencies and make one local verification path green.
3. Configure production Upstash Redis so OTP, booking, demo, receipt, checkout, chat, and review rate limits are distributed.
4. Make production missing Twilio fail closed; never accept `000000` outside local/dev.
5. Verify Supabase OTP/email throttles and have a manual account-creation fallback ready for onboarding calls.
6. Fix/validate Stripe Connect context for checkout confirmation, refunds, deposit balance charges, and webhook/reconcile flows in one end-to-end test property.
7. Replace booking-ref-only guest mutation endpoints with signed action tokens.
8. Stop public returning-guest lookup from exposing full phone numbers.
9. Add a pilot readiness check that covers Auth, Stripe, Connect, Redis, Resend, Supabase Storage, guide token secret, cron secret, Twilio, and VAPID key names.
10. Harden the iCal import stale-delete logic and reduce iCal export guest PII.
11. Sanitize blog markdown rendering before treating blog content as a CMS/editorial workflow.

## Addendum: Giuseppe PR #162 / Follow-Up Review

Added after reviewing Giuseppe's shared audit/fix plan and verifying GitHub PR metadata on May 6, 2026.

### Verified PR Status

- PR #162: `fix(pilot): collaborator data access + health checks`
- URL: `https://github.com/galatigiuseppe/Bedly/pull/162`
- Branch: `fix/pilot-followup-fixes` -> `main`
- State: open, ready for review, mergeable.
- Verified checks: Vercel passed, Vercel Preview Comments passed, `build-and-test` passed in 3m08s.
- Files changed: `src/lib/supabase/get-property-id.ts`, `src/app/api/health/route.ts`, `src/components/manager/Sidebar.tsx`, and new `docs/PILOT_AUDIT_FOLLOWUP_2026-05-06.md`.

PR #162 is complementary to PR #161, not a replacement. It addresses low-blast-radius follow-up items and documents deferred P0/P1 work.

### PR #162 Fixes To Account For

Covered once PR #162 is merged and deployed:

- `getOwnedPropertyIds(userId)` widens from owner-only properties to owned properties plus active `team_members` memberships. This should resolve empty aggregate views for collaborators in `/api/tasks`, `/api/bookings-list`, `/api/conversations`, `/api/rooms`, `/api/stats`, `/api/guests`, and `/api/agreements/download`.
- `getPropertyId()` changes the team-member lookup from `.single()` to `.limit(1).maybeSingle()`, avoiding `PGRST116` when a collaborator belongs to multiple properties.
- `/api/health` expands from a shallow DB/Resend check to fast env-presence checks for Stripe, Stripe Connect, Anthropic, Twilio, Slack, VAPID, Supabase, Upstash, cron, guide token, and deployed commit SHA.
- Sidebar stale comment is updated to match the intended post-#161 "Properties" discoverability behavior.

Integration caveat:

- The PR #162 diff is against `main`, where the Sidebar menu item is still conditional unless PR #161 lands first. The updated Sidebar comment assumes the PR #161 behavior. Merge order should be PR #161 fix/re-spin first, then PR #162, or the Sidebar comment/code can temporarily drift.

### PR #161 Current Blockers

Verified GitHub state for PR #161:

- PR #161: `https://github.com/galatigiuseppe/Bedly/pull/161`
- State: open, draft, mergeable.
- Checks: Vercel passed, but CI `build-and-test` failed.
- Failure matches Giuseppe's note: the test `src/app/api/auth/send-otp/__tests__/route.test.ts` expects the 16th same-email OTP request to be rate-limited under the default `15/hour` code limit. PR #161 changed the code default to `50/hour`, so the test expectation no longer matches.

Required PR #161 cleanup before merge:

- Revert OTP code defaults in `src/app/api/auth/send-otp/route.ts` back to `OTP_IP_LIMIT_PER_HOUR default = 30` and `OTP_EMAIL_LIMIT_PER_HOUR default = 15`.
- Keep pilot-specific OTP looseness in Vercel Production env vars instead: `OTP_IP_LIMIT_PER_HOUR=300`, `OTP_EMAIL_LIMIT_PER_HOUR=50`.
- Resolve the dirty `src/middleware.ts` issue called out in review so all production-critical middleware changes are either committed intentionally or removed from the PR/worktree.

### Latest Reported Vercel Env/Ops State

Giuseppe reports these production-scope changes were made without deploying:

- `VAPID_PRI_KEY` was replaced with `VAPID_PRIVATE_KEY`.
- A fresh VAPID keypair/public key was prepared in the PR comment path.
- `NEXT_PUBLIC_COMING_SOON=false` was removed because middleware treats only `"0"` as gate-off; missing env keeps the gate on.
- `OTP_IP_LIMIT_PER_HOUR=300` and `OTP_EMAIL_LIMIT_PER_HOUR=50` were set in Production.

Verification caveat:

- The available Vercel project API view confirms project metadata but does not expose env var names/values. Treat the env cleanup as reported by Giuseppe until verified through Vercel dashboard/CLI or by the expanded `/api/health` after merge/redeploy.

### Remaining P0/P1 From Giuseppe's Review

P0 still open:

- Direct-Charges Stripe checkout completion is missing in `src/app/api/stripe/connect/webhook/route.ts`. Checkout sessions created with `stripeAccount` fire `checkout.session.completed` on the connected account stream, but the Connect webhook currently handles only `account.updated`, `charge.refunded`, and `charge.refund.updated`. Result: real connected-account paid bookings can remain `pending` unless reconciled manually.
- Upstash Redis is still not provisioned, unless separately completed outside this audit. Without it, rate limits remain per-instance memory on Vercel.
- PR #161 cannot merge until OTP defaults move back to code-safe values and CI is green.

P1 soon:

- Connect webhook idempotency should be aligned with the main webhook's atomic insert-first pattern.
- Legacy `/api/onboarding` remains routable and does not match the OTP-based auth/setup model.
- Multi-room booking still has partial-state risk through parallel booking creation.
- A deeper `/api/readiness` should perform actual timed downstream checks, while `/api/health` stays fast.

### Updated Merge/Launch Sequence

1. Fix PR #161: revert OTP defaults, resolve middleware dirtiness, rerun CI.
2. Merge PR #161 and PR #162 together or in a controlled order that avoids Sidebar comment/code drift.
3. Open a separate P0 PR for Connect `checkout.session.completed` plus Connect webhook idempotency.
4. Verify Vercel env cleanup via dashboard/CLI and then via expanded `/api/health` after redeploy.
5. Provision Upstash Redis and add `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
6. Run a full pilot dry-run: fresh owner, OTP, Google fallback, setup, multi-property, collaborator login, booking widget, Stripe Connect payment, confirmation webhook, refund/reconcile, push notification, and guest chat.

## Code References

- Auth check: `src/app/api/auth/check-email/route.ts`
- OTP send: `src/app/api/auth/send-otp/route.ts`
- OTP verify UI: `src/app/login/verify/page.tsx`
- Signup/name UI: `src/app/login/name/page.tsx`
- Main setup route: `src/app/api/setup/route.ts`
- Legacy AI onboarding: `src/lib/agents/onboarding-agent.ts`
- Rate limiter: `src/lib/rate-limit.ts`
- Middleware auth/CSRF/coming-soon gate: `src/middleware.ts`
- Property access helper: `src/lib/supabase/get-property-id.ts`
- Booking creation action: `src/lib/actions/booking.ts`
- Booking API: `src/app/api/bookings/route.ts`
- Stripe checkout: `src/app/api/stripe/checkout/route.ts`
- Stripe main webhook: `src/app/api/stripe/webhook/route.ts`
- Stripe Connect webhook: `src/app/api/stripe/connect/webhook/route.ts`
- Stripe reconcile: `src/app/api/bookings/[ref]/reconcile-stripe/route.ts`
- Push server: `src/lib/push/server.ts`
- Health route: `src/app/api/health/route.ts`
