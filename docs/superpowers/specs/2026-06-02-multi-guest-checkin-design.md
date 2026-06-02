# Multi-guest check-in — redesign

**Status:** Draft — pending implementation plan
**Date:** 2026-06-02
**Authors:** Giuseppe, Claude
**Replaces:** Current StepShare wizard step + manager booking-detail multi-guest counter

---

## Problem

The current multi-guest check-in flow fails the booker in three observable ways:

1. **StepShare comes before Consent and arrives empty.** The wizard order is `upload → selfie → verify → share → consent → save → success`. The Share step needs companion `booking_guests` rows to populate; but those rows are only created on Consent (manifest PATCH). For 2+ adult bookings the booker hits Share with an empty list, no buttons to copy/share, and proceeds confused.
2. **The `/api/stay/[id]/guest-links` endpoint has structural bugs.** The "exclude booker" filter compares `booking_guests.id` against `bookings.guest_id` — two unrelated UUID spaces. The booker's row is never excluded; the `slice(0, expectedCompanions)` then returns the booker (created first) instead of the companion. Net effect: empty UI, no share buttons.
3. **Both the wizard "Already completed" screen and the portal banner declare success based on `precheckin_completed_at` alone**, ignoring whether companions have completed. A booker who finishes their own check-in for a 2-adult booking sees green ✓ "Check-in completed" while one row is still missing entirely.

Underneath: there is no single source of truth for "where is each guest in the flow", no UI for the booker to manage companions in one place, and no mechanism for the booker to fill in data for someone who can't (a minor) or won't (an elderly non-tech traveller).

## Goals

1. Booker has a single, persistent "Gestione ospiti" dashboard that shows the live state of every guest on the booking.
2. The dashboard is reachable from the portal home and persists across sessions — leaving and returning works.
3. The booker can share per-companion links (WhatsApp / copy / email) and resend when needed.
4. The booker can fill data on behalf of:
   - **Any minor** — always, by legal default (TULPS Art. 109 — parent/guardian represents).
   - **An adult companion** — with an explicit consent checkbox ("X is present and has authorised data transmission to the public-security authorities") and an audit log entry.
5. The portal banner and wizard distinguish "you're done" (booker scope) from "everyone's done" (booking scope).
6. Companion reminders fire automatically at T-3 / T-1 / T-0 (existing infra). A T-1 exception email to the booker fires when a companion is still incomplete.
7. Compliance gating (Alloggiati submission, access code release) treats per-row state correctly, not booker submission alone.

## Non-goals

- Push notifications to the booker. Email-only.
- Redesigning the companion mini-wizard at `/guest-doc/[token]`. Keep as-is, only thread `submitted_by='self'` and `link_opened_at` writes.
- New SMS or chat-app integrations. WhatsApp share uses `wa.me/?text=` (no API).
- Multi-guest support for the booker wizard itself — booker still does just their own document/selfie. Group entry is via the dashboard.
- Auto-translation of disclaimer text. Use existing i18n keys.

## Design

### Architecture

Two phases:

1. **Booker wizard** (single guest, includes the booker only) — `upload → selfie → verify → consent → done`. Step Share is removed from the wizard.
2. **Gestione ospiti dashboard** — appears immediately after Consent for any multi-guest booking, and remains accessible from the stay portal home. Single source of truth for the group's progress.

Mental model:
- Wizard = "my data" (booker)
- Dashboard = "the group" (booker as light coordinator)
- Companion mini-wizard at `/guest-doc/[token]` = "my data" (companion)

Single-guest bookings never see the dashboard — wizard goes straight from Consent to a static Done screen.

### Data model

Migration 091 adds four columns to `booking_guests`:

```sql
alter table public.booking_guests
  add column link_opened_at timestamptz,
  add column submitted_by text
    check (submitted_by in ('self', 'booker', 'booker_minor')),
  add column booker_notified_at timestamptz,
  add column manual_consent_at timestamptz;
```

| Column | Meaning |
|---|---|
| `link_opened_at` | First time the companion accessed `/guest-doc/[token]`. Idempotent (set once). Drives the "opened but not finished" badge. |
| `submitted_by` | Path of data entry. `'self'` = companion completed via mini-wizard. `'booker'` = booker used "Compila io" for an adult. `'booker_minor'` = booker filled a minor's data. Drives the manager's verification confidence display. |
| `booker_notified_at` | Last time we emailed the booker about this row being incomplete. Debounce — at most one email per booking_guests row per booking lifetime. |
| `manual_consent_at` | Set when the booker confirms the "Compila io" disclaimer for an adult. Paired with an `audit_logs` entry. |

No new tables. Existing `audit_logs` (migration 058) is reused for "Compila io" tracking with `event = 'guest.compiled_by_booker'`.

#### Derived state

A pure helper `deriveGuestState(row): GuestState` lives in `src/lib/booking-guests/state.ts` and is the single source of truth for what the UI shows. States:

| State | Condition | UI tone |
|---|---|---|
| `pending` | placeholder, no link_sent (rare — interrupted lazy create) | grey |
| `link_sent` | `doc_upload_token` is set, `link_opened_at IS NULL` | amber |
| `opened` | `link_opened_at IS NOT NULL`, `document_id IS NULL` | orange |
| `self_done` | `submitted_by = 'self'` | green (with score) |
| `manual_done` | `submitted_by = 'booker'` | green + "Manuale" sub-badge |
| `minor_done` | `submitted_by = 'booker_minor'` | green + "Tutore" sub-badge |
| `incomplete` | none of the above at check-in date | red |

### API surface

#### New

**`GET /api/stay/[bookingId]/guests?token=<HMAC>`**

Returns the booker's view of the whole group. Replaces the buggy `/guest-links` endpoint.

```ts
{
  booker: {
    id: string,
    name: string,
    state: GuestState,  // typically 'self_done'
    editable: boolean,
    faceScore: number | null,
    livenessScore: number | null
  },
  companions: Array<{
    id: string,
    name: string,
    isMinor: boolean,
    state: GuestState,
    link?: string,           // /guest-doc/[token] absolute URL, when applicable
    openedAt?: string,
    completedAt?: string,
    faceScore?: number,
    livenessScore?: number
  }>,
  allComplete: boolean
}
```

Auth: same HMAC token used by `GET /api/stay/[bookingId]`. The endpoint also lazy-creates companion placeholder rows (via the shared `ensureCompanionPlaceholders` helper from commit `c02a853`) before reading, so the dashboard never shows fewer than expected.

**`POST /api/stay/[bookingId]/guests/:guestId/fill?token=<HMAC>`**

The "Compila io" flow. Booker submits data on behalf of an adult companion or a minor.

```ts
// Request (multipart/form-data)
{
  guest: {                          // anagraphic fields
    firstName, lastName, birthDate, nationality,
    sex?, birthPlaceCountry?, residenceCountry?,
    docType?, docNumber?, docIssuingCountry?
  },
  documentFront?: File,             // optional for adults, omitted for minors
  documentBack?: File,
  disclaimerAccepted: true          // required for adults only
}
```

Server-side rules:
- Target guest must be in this booking.
- If `is_minor = true` → `submitted_by = 'booker_minor'`, no `disclaimerAccepted` required, `documentFront` ignored if present.
- If `is_minor = false` → `submitted_by = 'booker'`, `disclaimerAccepted` must be `true` (400 otherwise), `manual_consent_at = now()`. If `documentFront` provided, store via the same code path as `/save-docs` and set `face_verified_by = 'manual'`, `face_verified = null` (host reviews).
- Already-completed guests (any `submitted_by` set) → 409.
- Writes one `audit_logs` row: `event = 'guest.compiled_by_booker'`, `target_id = guestId`, `metadata = { ip, user_agent, disclaimer_text_version: 'v1' }`.

#### Changed

**`PATCH /guest-doc/[token]` (existing companion mini-wizard submit)**

- Sets `submitted_by = 'self'` on the row when the manifest write succeeds.

**`GET /guest-doc/[token]` (existing companion mini-wizard mount)**

- Sets `link_opened_at = now()` idempotently (only when currently NULL).

**`POST /api/stay/[bookingId]/guests/:guestId/resend?token=<HMAC>`**

Rotates the `doc_upload_token` and extends `doc_upload_token_expires_at`. Sends an email to `row.email` if it's set. Existing manager endpoint logic is extracted into a shared service so both this booker route and the existing manager route call the same code path.

#### Deprecated

**`GET /api/stay/[bookingId]/guest-links`** — keeps responding for the migration window but logs a deprecation warning. Removed in a follow-up commit after the dashboard ships and the wizard's StepShare is removed.

#### Cron

**New: `/api/cron/companion-reminders` (daily)**

For each `booking_guests` row that is not in a `*_done` state and where the corresponding booking's `check_in` is approaching:

```
T-3 days before check_in → email guest if reminder_t3_sent_at IS NULL, set it
T-1 day  before check_in → email guest if reminder_t1_sent_at IS NULL, set it
T-1 day  before check_in → email booker if booker_notified_at IS NULL, set it
T-0 (check-in day)       → email guest if reminder_d0_sent_at IS NULL, set it
```

Skips rows whose `email` is NULL (silently — booker still sees "Da fare" indefinitely; booker email at T-1 fires anyway and pushes responsibility back).

**Changed: `/api/cron/access-info-send`**

The internal `isManifestComplete()` helper is replaced with `isBookingFullyReady()` which reads `deriveGuestState()` per row and requires every row to be in a `*_done` state. Access code release semantics unchanged externally.

### UI — dashboard

Mobile-first (390px reference), one card per guest, vertical stack. Sticky header with progress.

**Sticky header**

```
2 di 4 ospiti completi             CG-D5D62D08
[■■■■■■■■■■░░░░░░░░░░] 50%
```

**Booker card** (always present, always green)

- Header: "Giuseppe Galati" + "Tu (booker)" + ✓ Verificato badge
- Body: face match + liveness scores + verification timestamp
- Actions: "Modifica" | "Vedi selfie"

**Adult companion card — `self_done` / `manual_done`**

- Header: name + role label + ✓ Verificato badge (with "Manuale" sub-badge for `manual_done`)
- Body: face match score (if AI) OR "Compilato da te il {date}" (if manual)
- Actions: "Vedi dati"

**Adult companion card — `link_sent` / `opened`**

- Header: "Adulto 2" or name + status badge (Da fare / Aperto)
- Body: "Link inviato {time} · Non ancora aperto" or "Aperto {time} · Compilazione in corso"
- Actions: 📱 WhatsApp · Copia link · Compila io · (icon-only) Rimanda

**Minor card — pending**

- Header: "Minore 1" + 📝 Da compilare badge (blue)
- Body: "Solo dati anagrafici, no documento. Inserisci come tutore legale."
- Actions: "Compila ora" (single primary CTA)

**Footer**

- "Torna al portale" outline button (full-width)
- Hint: "Aggiornato in tempo reale. Riceverai email se qualcuno è in ritardo."

**Polling**

Dashboard polls `GET /guests` every 15 seconds while open. When a companion's state changes (e.g., `link_sent → opened`), the card animates. Lower frequency than realtime channel; acceptable since stale data ≤15s is not blocking.

**"Compila io" modal — adult**

Modal with the same field set as Step Verify of the wizard:
- First name, last name, sex, birth date, nationality, birth place country, residence country
- Doc type, doc number, doc issuing country
- Optional file inputs: documentFront, documentBack
- Required checkbox: *"Confermo che questa persona è presente e ha autorizzato la trasmissione dei suoi dati alle autorità di pubblica sicurezza ai sensi dell'art. 109 TULPS. Mi assumo la responsabilità di questa dichiarazione."*
- Cancel | Salva

Submit disabled until checkbox is ticked and required fields are filled.

**"Compila io" modal — minor**

Same field set minus the doc fields and the checkbox. Different copy header: "Compila come tutore legale".

### Portal banner

Same StatusBanner component, additional dimension: `allComplete`.

- Booker not done → amber "Compila il modulo di check-in" (current behaviour)
- Booker done, all complete → green "Check-in completato" + "Modifica il mio check-in"
- Booker done, missing companions → green "Tu sei a posto" + amber "Mancano {n} ospite/i" + primary button "Gestisci ospiti" (links to dashboard route, not wizard)

### Routes

- `/stay/[bookingId]/check-in` — booker wizard (no Share step)
- `/stay/[bookingId]/guests` — new dashboard route, token-gated like the rest
- `/stay/[bookingId]` — portal home, banner links to either wizard or dashboard depending on state
- `/guest-doc/[token]` — unchanged companion mini-wizard

## Edge cases

- **Token expires (>14d)**: mini-wizard shows "Link scaduto. Chiedi al booker di rimandare". Booker's "Rimanda" button is always visible, rotates the token.
- **Companion opens but doesn't finish**: `link_opened_at` set, state = `opened`. Reminder cron keeps firing.
- **Companion completes but face_verified=false**: card shows verde "Verificato" (data was submitted); host's `BiometricPanel` in `BookingGuestsSection` shows the actual verdict for the manual review queue.
- **"Compila io" without document upload (adult)**: allowed. `face_verified_by = 'manual'`, `face_verified = NULL`. Host can request the document later via "Rimanda" which sends a fresh link.
- **Booker tries "Compila io" on an already-completed guest**: 409 from API; UI shows "Visualizza dati" instead of "Compila io".
- **Race: companion submits + booker submits "Compila io"**: last-write-wins on `booking_guests`. Both attempts in `audit_logs`. UI converges on next poll.
- **Booking with adults = 1**: dashboard never rendered. Wizard goes Consent → static Done. The new GET /guests endpoint still returns a sensible (empty companions) shape if called.
- **Booking with adults ≥ 5**: UI scales by scrolling. Query is O(N), N ≤ 10 in practice. No virtualisation needed.
- **`manifest_strict = true` + companion incomplete at check-in**: `access-info-send` cron doesn't release the access code. Host gets the alert it already gets today via the existing notification path.
- **Booker abandons dashboard**: state persisted on DB. Reopening the portal shows the same banner; clicking "Gestisci ospiti" returns to the dashboard.
- **Email reminder to a companion without an email**: cron skips the email but still increments `reminder_*_sent_at` to avoid retrying. Booker email at T-1 fires regardless and points at the share buttons.

## Testing

**Unit (Vitest):**

- `deriveGuestState()` — coverage for all 7 states + transitions.
- API ownership/auth guards — all endpoints.
- "Compila io" validation: adult requires `disclaimerAccepted`, minor ignores it.
- Cron logic: which reminder fires at which threshold; idempotency of `_sent_at` writes.

**Integration:**

- `POST /guests/:id/fill` (adult) → writes `audit_logs` entry, sets `submitted_by='booker'`, sets `face_verified_by='manual'` only if doc uploaded.
- `POST /guests/:id/fill` (minor) → no `manual_consent_at`, `submitted_by='booker_minor'`, no `face_*` writes.
- `POST /guests/:id/resend` → token rotation, expiry extension, optional email side-effect.
- Companion mini-wizard PATCH → `submitted_by='self'`, `link_opened_at` set idempotently on GET.

**E2E manual (staging):**

1. Booker completes their own wizard for a 4-guest booking (2 adults companions + 1 minor) → lands on dashboard. Sees 1/4 progress.
2. Click WhatsApp on Adulto 2 → confirm `wa.me` opens with pre-populated message.
3. Click "Compila io" on Minore 1 → form opens without disclaimer → submit → card flips green with "Tutore" sub-badge. Progress 2/4.
4. Click "Compila io" on Adulto 3 → form WITH disclaimer → upload doc → submit → card flips green with "Manuale" sub-badge. Progress 3/4.
5. From another browser, open Adulto 2's link → complete mini-wizard → submit. Within 15s the booker's dashboard reflects 4/4 + allComplete.
6. Close dashboard tab → reopen portal → banner says green "Check-in completato" with only "Modifica il mio check-in" CTA.

## Risks

- **Audit log of "Compila io" depends on app-supplied IP/UA**: not court-grade. We're banking on the disclaimer text + timestamp as the legal artefact. The audit log is a fraud-deterrent, not a forensics primitive.
- **`link_opened_at` is best-effort**: any caching layer in front of the GET could mask early opens. Acceptable — used for UI nudge only, not for legal state.
- **Reminder cron drift**: if the cron skips a day (Vercel cron is sometimes flaky), some emails may be late. Idempotency on `_sent_at` prevents double-sends; missed sends just push everything later by a day.
- **WhatsApp share isn't trackable**: we know the booker clicked the button (client analytics) but not whether the message was sent or delivered. UI shouldn't pretend otherwise.

## Open questions

None at spec time. Decisions resolved during brainstorming:

- Share is a destination (post-success dashboard), not a step in the wizard. (Option B)
- Booker can fill for minors always (legal), for adults with explicit consent + audit trail. (Option C)
- Vertical card layout, one per guest, sticky progress header. (Layout A)
- Reminders auto to companion at T-3/T-1/T-0; booker emailed only at T-1 if companion incomplete. (Refined Option C)

## Out of scope (tracked separately)

- Centralised "Pending review" workflow for the host (issue #305).
- Liveness score persistence (issue #304) — wired in this work via the existing column added in migration 090.
- Companion bulk reminder UI on the host dashboard (post-pilot).
