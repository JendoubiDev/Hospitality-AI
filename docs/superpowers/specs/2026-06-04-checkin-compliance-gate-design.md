# Spec — Close automated check-in: compliance gate before access-code release (#216)

**Date:** 2026-06-04
**Issue:** #216 (epic: redesign manifest flow + auto-submit to Alloggiati/ROS before releasing access code)
**Status:** design — pending user review

## Problem

Issue #216's six sub-PRs (A–F) are substantially shipped: manifest is collected at the
stay-portal check-in wizard, the cron gates access-code release on manifest completeness,
real SOAP clients exist for **Alloggiati Web** (Polizia di Stato / "Questura", TULPS Art. 109)
and **ROS 1000** (Regione Toscana statistics), document upload + Didit liveness work, and the
`compliance_submissions` table records submissions.

**But the epic's central legal invariant is inverted.** In `src/lib/checkin/release-access.ts`,
`releaseAccessCodeIfReady` currently:

1. stamps `bookings.access_info_sent_at` + `checkin_status='ready'` → **releases the code**,
2. emails the access code to the guest,
3. **then** fires `submitAlloggiatiForBooking` / `submitRos1000ForBooking` as fire-and-forget.

TULPS Art. 109 requires registering guests with the police **before** giving physical access.
Today the code is released first; the compliance submission runs after, and on failure:

- `access_info_sent_at` is already set, so the hourly/daily cron never re-attempts → **no retry**,
- only `console.error` is logged → **no host alert**.

Two further gaps surfaced during design:

- **Observability:** the host cannot see, per booking, that data reached *both* authorities. The
  protocol numbers returned by each authority are stored in `compliance_submissions.submission_ref`
  but no dashboard surface shows a per-authority breakdown.
- **Testability:** the SOAP clients only perform real registrations (`SendSchedule` / `InviaSchedula`).
  The only way to "test" today is to register real guests with the police. Alloggiati Web exposes a
  `Test` SOAP method that validates the exact payload without registering — not yet implemented.

## Decisions (agreed during brainstorming)

1. **Failure policy: hard-gate + manual host override.** Access code is NOT released until the
   required compliance submission(s) succeed. The host has a dashboard override to release manually
   when they take responsibility for registering by hand.
2. **Retry cadence: hourly cron.** On submission failure `access_info_sent_at` stays NULL, so the
   booking is re-attempted every hour until success or check-in.
3. **No-provider properties unchanged.** Properties with no Alloggiati/ROS credentials configured
   release the code as today (manifest-completeness gate only). The compliance hard-gate applies
   **only** where a provider is configured.
4. **Full closure scope:** all of the below, including observability + test-submission.

## Architecture

The compliance gate lives **inside `releaseAccessCodeIfReady`** — the single release path, called
from both the cron (`access-info-send`) and the real-time "last companion finalized" trigger in
`src/app/api/guest-doc/[token]/route.ts`. Putting the gate here guarantees both entry points enforce
it. (Alternative — gating only in the cron — rejected: the companion-finalize path would bypass it.)

### Required-providers model

For a booking's property, the **required provider set** `R` is:

- `alloggiati_web` if `alloggiati_ws_user` AND `alloggiati_ws_password` are set
- `ros1000` if `ros1000_ws_user` AND `ros1000_ws_password` AND `ros1000_structure_code` are set

Release requires a `compliance_submissions` row with `success=true` for **every** provider in `R`
(AND semantics). If `R` is empty, the compliance gate is skipped.

## Components

### 1. Submit functions return an outcome
`src/lib/compliance/alloggiati-api.ts`, `ros1000-api.ts`:
`submitXForBooking(...)` changes `Promise<void>` → `Promise<{ ok: boolean; error?: string; ref?: string }>`.
They remain idempotent (existing success row → short-circuit, return `{ ok: true }`) and continue to
write `compliance_submissions` rows.

### 2. Invert the gate in `releaseAccessCodeIfReady`
New order:
1. Resolve `R` from the property's credentials.
2. If `R` is non-empty: for each provider without an existing `success=true` row, `await` its submit.
   Collect outcomes (already-successful providers short-circuit cheaply).
3. If every provider in `R` is now successful → stamp `access_info_sent_at` + `checkin_status='ready'`,
   email the access code (unchanged downstream).
4. If any required provider failed → do **not** stamp/email. Fire a host alert (deduplicated, §5).
   Return `{ released: false, reason: 'compliance_pending' }`.

The existing pre-checks (`checkin_type='self'`, access_info configured, guest email present) stay.

### 3. Hourly cron
`vercel.json`: `access-info-send` schedule `0 9 * * *` → `0 * * * *`. The booking query window
(check_in within next 24h, `access_info_sent_at IS NULL`) is unchanged, so failed bookings are
re-attempted each hour. Manifest-reminder emails are already throttled by the existing
`maybeSendManifestReminder` helper (verify the throttle window ≈ 24h so hourly ticks don't spam).

### 4. Migrations
- **`092_bookings_compliance_alert.sql`** — add `bookings.compliance_alert_sent_at timestamptz null`.
- **`093_compliance_submissions_manual_override.sql`** — extend the `authority` CHECK constraint to
  allow `'manual_override'` (currently `'alloggiati_web' | 'ros1000'`).
- **`094_drop_manifest_strict.sql`** — drop `bookings.manifest_strict` (legacy, no longer enforced).

### 5. Host alert (deduplicated)
On the first compliance failure during a release attempt, send the host a Slack message
(per-host routing in `src/lib/pilot-hosts.ts`) + email, then stamp `bookings.compliance_alert_sent_at`.
Subsequent hourly failures for the same booking do not re-alert. Cleared (set NULL) on successful
release or manual override so a future re-submission could alert again if needed.

### 6. Manual override
`POST /api/manager/bookings/[id]/release-access` (manager auth, `requireMfa` consistent with other
sensitive manager actions). Behaviour:
- Releases the access code (stamp + email) bypassing the compliance gate.
- Writes a `compliance_submissions` row `authority='manual_override', success=true` so the hourly
  cron stops retrying and the gate is satisfied.
- Writes an `audit_logs` entry: actor, booking, timestamp, and a required free-text `reason`.

UI: a button on the manager booking detail page (`BookingGuestsSection` / booking detail), shown only
when `checkin_type='self'` AND manifest complete AND compliance pending (no success row for some
provider in `R`). Confirmation dialog: "Confermi di registrare manualmente questi ospiti presso
l'autorità? Il codice verrà rilasciato." with the reason field.

### 7. `manifest_strict` cleanup
Remove the toggle from `src/app/manager/settings/property/page.tsx` and any remaining reads; drop the
column (migration §4). Verify no code path still reads it.

### 8. Per-authority observability (booking detail)
A compliance panel on the booking detail page driven by `compliance_submissions` for the booking.
For each authority in `R` (and any `manual_override` row), show: status (✅ inviato / ⏳ in sospeso /
❌ errore), the **protocol number** (`submission_ref`), `submitted_at`, and `error_message` on failure.
New read endpoint `GET /api/manager/bookings/[id]/compliance` (manager auth) returns the rows; the
panel renders them. This is how the host confirms, per booking, that data reached both Questura and ROS.

### 9. Test submission (dry-run)
Implement Alloggiati Web's `Test` SOAP method in `alloggiati-api.ts`:
`testAlloggiatiSubmission(booking, creds) → { ok, rowErrors[] }` — generates the exact `.txt` and calls
`Test` (validates server-side, **does not register**). Expose via
`POST /api/manager/bookings/[id]/compliance-test` (manager auth) and a "Prova invio" button on the
booking detail panel; render the row-by-row validation result. Test runs are **not** persisted as
`success` rows (they are not real registrations) — they return their result to the UI only.
For ROS 1000: check whether the WSDL offers a validation/test operation; if it does, mirror this. If
not, document that ROS dry-run falls back to the existing credential test, and note it in the UI.

### 10. Tests + docs
Integration tests on `releaseAccessCodeIfReady` (mocked submit clients + admin):
- no provider configured → released (manifest complete).
- provider configured + submit success → released, code emailed.
- provider configured + submit fails → not released, `compliance_pending`, alert sent exactly once,
  `access_info_sent_at` still NULL; next attempt → success → released.
- both Alloggiati + ROS configured → released only when both succeed (AND gate).
- manual override → released + `audit_logs` row + `manual_override` success row.
Unit tests for the dry-run validation parsing. Update `CLAUDE.md` (check-in/compliance section) and
the host onboarding notes.

## Data flow (happy path, Tuscany property with both providers)

```
T-24h..T-0, hourly cron
  → manifest complete? ─no→ throttled reminder email, skip
        │yes
  → releaseAccessCodeIfReady
       R = {alloggiati_web, ros1000}
       submit alloggiati → success row (proto A)
       submit ros1000    → success row (proto B)
       both ok → stamp access_info_sent_at + checkin_status=ready
               → email access code
  → booking detail panel shows: Questura ✅ proto A · ROS ✅ proto B
```

Failure path: any submit fails → no stamp, alert host once, booking re-tried next hour; host may use
"Prova invio" to diagnose or "Override manuale" to release and register by hand.

## Out of scope
- New compliance providers beyond Alloggiati Web + ROS 1000 (e.g. SIBA other regions).
- Sending document images to authorities (not legally required; Didit anti-fraud already exists).
- Escalation alerts (a second alert closer to check-in) — single dedup alert + dashboard visibility
  is sufficient for the pilot; revisit if hosts miss the first alert.

## Risks
- **Provider outage blocks check-in.** Mitigated by hourly retry + host alert + manual override.
- **`Test` method differences** between Alloggiati environments — validate against the real WSDL during
  implementation; gate the "Prova invio" button behind configured credentials.
- **Dropping `manifest_strict`** — confirm zero remaining reads before the migration runs.
