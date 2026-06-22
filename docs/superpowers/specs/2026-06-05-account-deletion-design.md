# Spec — Self-service account deletion (host)

**Date:** 2026-06-05
**Origin:** A host has no way to delete their Bedly account. This is a GDPR / nFADP right-to-erasure requirement and a launch blocker.

## Constraints discovered

- **Auth is OTP-based (auth-v2).** There is no password to verify — `/api/auth/update-email` is soft-disabled for exactly this reason. Re-authentication must use an email OTP challenge (`signInWithOtp` + `verifyOtp`), which the codebase already has (`/api/auth/send-otp`, `/api/auth/verify-otp`).
- **Some data cannot be hard-deleted** under IT/EU law even on request: `payments` (fiscal), `compliance_submissions` (Alloggiati/police), `booking_guests` (TULPS art. 109), `rental_agreements` (non-repudiation). The right to erasure is satisfied for these via **anonymization + retention** of the minimum legal record.
- **Existing infra:** team-member permanent delete already uses `supabase.auth.admin.deleteUser()` (`src/app/api/team/route.ts`) — the reusable pattern. `requireAuth({ requireMfa: true })` exists. Destructive-confirm UI pattern exists (team delete `ResponsiveDialog`).
- **Owner model:** `properties.owner_user_id → auth.users` is `ON DELETE SET NULL` (properties are NOT cascade-deleted with the user). `stripe_connect_accounts.owner_user_id → auth.users` is `ON DELETE CASCADE`. `host_profiles`, `push_subscriptions`, `demo_access_codes` cascade on auth delete. `audit_logs.user_id` is `SET NULL`.
- **Collaborators:** `team_members.property_id → properties ON DELETE CASCADE`; `team_members.auth_user_id → auth.users` (no cascade). So deleting an owner's properties removes their `team_members` rows but leaves the collaborators' auth users orphaned — they must be deleted explicitly.
- **Stripe:** subscription billing uses `properties.settings.stripe_customer_id` (no Postgres subscription table; queried from Stripe). Payouts use `stripe_connect_accounts` (+ `properties.stripe_connect_account_id` FK).
- **Host PII** lives in: `auth.users` (email), `host_profiles` (cascade), `properties.settings.hostPhone` + `.emergencyContact`. Guest PII is NOT in scope (it's the host's customers' data, with its own compliance retention — the host's erasure right doesn't extend to it).

## Decisions (from brainstorming)

- **Adaptive model**, **immediate** (no grace period), **OTP email re-auth**.
- **`hasRetainedData`** = the owner has ≥1 row in any of: `payments`, `compliance_submissions`, `booking_guests`, or `rental_agreements (status='accepted')`, scoped to the owner's properties.
- **Branch A — no retained data** ("signed up, tried it, leaving"): full clean delete.
- **Branch B — retained data exists**: anonymize host PII + archive, keep the legally-required records.

## Flow

```
Account settings → "Elimina account" (destructive section)
  → dialog: [Invia codice] → POST /api/auth/send-otp { email: currentUser.email }
  → guest enters 6-digit code + types "ELIMINA"
  → POST /api/account/delete { code }
       requireAuth()  (must be logged in)
       verify OTP: supabase.auth.verifyOtp({ email, token: code, type: "email" })  → 401 if invalid
       admin = createAdminClient()
       ownedPropertyIds = properties where owner_user_id = user.id
       collaboratorAuthIds = team_members.auth_user_id where property_id in ownedPropertyIds (non-null)
       cancel Stripe subscriptions for settings.stripe_customer_id (immediate)
       hasRetainedData? ──┐
         A (no):          │ delete properties where owner_user_id=user.id (cascade rooms/bookings/extras/tasks/messages/ical/…)
         B (yes):         │ for each owned property: set archived_at=now(),
                          │   settings = settings - hostPhone - emergencyContact, stripe_connect_account_id=NULL
         both:            │ delete collaborator auth users (admin.auth.admin.deleteUser per collaboratorAuthIds)
                          │ admin.auth.admin.deleteUser(user.id)
                          │   → cascade: host_profiles, push_subscriptions, stripe_connect_accounts, demo_access_codes
                          │   → SET NULL: properties.owner_user_id (B), audit_logs.user_id
       return { ok: true }
  → client: supabase.auth.signOut() → redirect /account-deleted
```

## Components / changes

### Migration
- `supabase/migrations/096_properties_archived_at.sql`: `ALTER TABLE properties ADD COLUMN IF NOT EXISTS archived_at timestamptz;` (mirrors the bookings soft-delete pattern from migration 083). Applied to staging now, prod at promote.

### API — `POST /api/account/delete` (new)
- `requireAuth()` → 401 if not logged in.
- Body `{ code: string }`. Verify the OTP for `user.email` via a server supabase client `verifyOtp({ email, token: code, type: "email" })`. On failure → 401 `{ error: "Invalid or expired code" }`. Rate-limit by IP + user (mirror verify-otp limits).
- Use the **admin client** for all deletions.
- Compute `ownedPropertyIds`. Gather `collaboratorAuthIds`.
- **Stripe:** read `stripe_customer_id` from any owned property's `settings`; if present, list the customer's subscriptions and cancel each active one (`stripe.subscriptions.cancel`). Best-effort: a Stripe failure is logged but does not abort the deletion (the user still gets erased; billing can be reconciled). The Connect account row is removed by the auth-delete cascade; the Stripe-side Connect account is left orphaned (harmless — documented).
- **Branch A (`!hasRetainedData`):** `delete from properties where owner_user_id = user.id` (cascades all owned content).
- **Branch B (`hasRetainedData`):** for each owned property, `update`: `archived_at = now()`, strip `hostPhone` + `emergencyContact` from `settings` (jsonb), `stripe_connect_account_id = NULL`. Keep bookings/payments/guests/compliance/agreements intact.
- **Both:** delete each collaborator auth user (`admin.auth.admin.deleteUser`), then `admin.auth.admin.deleteUser(user.id)`.
- Write an `audit_logs` row `action: "account.delete"` with `{ branch: "A"|"B", propertyCount }` BEFORE deleting the user (so it survives as a SET-NULL'd record).
- Return `{ ok: true, branch }`.

### UI — Account settings (`src/app/manager/settings/account/page.tsx`)
- New destructive section at the bottom: heading + short explanation + `Button variant="destructive"` "Elimina account".
- Click → `ResponsiveDialog`: explains consequences (irreversible; subscription cancelled; if you have bookings, fiscal/compliance records are kept anonymized as required by law). A `[Invia codice]` button calls `/api/auth/send-otp` with the user's email; then a 6-digit code input + a text input that must equal `ELIMINA`; the final `variant="destructive"` button is disabled until both the code is non-empty and the confirm word matches.
- On confirm → `POST /api/account/delete { code }` → on success `supabase.auth.signOut()` (client) → `router.push("/account-deleted")`. On error → toast.
- Follows the page's existing atomic-section style (no global save bar).

### Goodbye page — `src/app/account-deleted/page.tsx` (new)
- Public, minimal: "Il tuo account è stato eliminato." + a line that legally-required records (invoices, police/tourism submissions) are retained anonymized per law, + a link to the homepage. Localized.

### i18n
- `account.deleteTitle`, `account.deleteDesc`, `account.deleteButton`, `account.deleteDialogTitle`, `account.deleteDialogDesc`, `account.deleteSendCode`, `account.deleteCodeSent`, `account.deleteCodeLabel`, `account.deleteConfirmLabel` ("Digita ELIMINA per confermare"), `account.deleteConfirmWord` ("ELIMINA" — localized? keep "ELIMINA" constant across locales to keep the check simple, or localize; **decision: keep the typed word per-locale** = `DELETE`/`ELIMINA`/`LÖSCHEN`/`SUPPRIMER` via the i18n key, and the UI compares against that key's value), `account.deleteConfirmButton`, `account.deleteSuccess`, `account.deleteFailed`, plus `accountDeleted.title`/`.body`/`.home` for the goodbye page. All EN/IT/DE/FR.

## Error handling / edge cases

- **OTP invalid/expired** → 401, dialog shows error, user can resend.
- **Google-only account** (no email OTP): `send-otp` returns `reason: "google_only_account"`. For these, deletion confirmation falls back to **typed-word only** (`ELIMINA`) + the active session — surfaced in the dialog ("Confermi come account Google"). (Edge case; most hosts are email-OTP.)
- **Stripe cancel fails** → logged, deletion proceeds (erasure is the legal priority; billing reconciled separately).
- **Re-entrancy / partial failure:** order is Stripe → property delete/anonymize → collaborators → owner. If the process dies mid-way, the owner auth user still exists (deleted last) so the user can retry. Owner deletion is the final, irreversible step.
- **Last step is auth delete:** once `deleteUser(owner)` succeeds the session is invalid; the client sign-out is best-effort cleanup.

## Testing

- `hasRetainedData`: true when any of payments / compliance_submissions / booking_guests / accepted rental_agreements exist for owned properties; false otherwise.
- Route: 401 without auth; 401 on bad OTP; **Branch A** path issues a `properties` delete + collaborator + owner `deleteUser` and no archive; **Branch B** path archives + scrubs settings + nulls connect FK + keeps bookings, then collaborator + owner delete; Stripe cancel called when `stripe_customer_id` present; Stripe failure does not abort; audit row written before owner delete. (Mock the admin client + Stripe, mirroring existing route tests like `team`/`booking`.)
- UI: destructive button disabled until OTP code present AND confirm word matches; calls send-otp then delete; signs out on success.

## Files

- Create: `supabase/migrations/096_properties_archived_at.sql`, `src/app/api/account/delete/route.ts` (+ test), `src/lib/account/delete-account.ts` (the orchestration helper + `hasRetainedData`, unit-tested), `src/app/account-deleted/page.tsx`.
- Modify: `src/app/manager/settings/account/page.tsx`, `src/lib/i18n/translations.ts`, `CLAUDE.md`, `docs/architecture.html`.

## Out of scope

- 30-day grace period / reversible deferred deletion (chosen: immediate).
- Erasure of guest personal data (separate retention regime; not the host's erasure right).
- Deleting the Connect account on Stripe's side (left orphaned; our row is cascade-removed).
- Anonymizing already-paid booking guest rows beyond what compliance requires.
- Collaborator self-deletion (this spec is the owner deleting their own account; collaborators are removed via the existing Team UI).
