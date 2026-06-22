# Compliance Mode — Auto vs Manual Questura Registration

**Date:** 2026-06-05
**Status:** Approved (brainstorming with Giuseppe)
**Origin:** Pilot host feedback — a client wants to choose whether Bedly registers guests with the Questura (Alloggiati Web) automatically or whether he handles registration himself.

## Problem

Today the Alloggiati gate on access-code release is **implicit**: if a property has complete Alloggiati credentials (user + password + WS key), `releaseAccessCodeIfReady` hard-gates the code on a successful SOAP submission; if not, the code releases on document completeness alone. This is invisible and all-or-nothing — a host with credentials configured cannot pause auto-submission, and a host without them has no explicit "I handle it myself" state.

Legal framing: guest registration with the Questura (Alloggiati Web) is mandatory by law in Italy (art. 109 TULPS, within 24h of arrival). The choice Bedly offers is therefore **who performs the submission** — Bedly automatically, or the host manually on the portal — never "don't register".

## Decisions (from brainstorming)

| Question | Decision |
|---|---|
| Number of states | **Two**: `auto` (Bedly submits, gates the code) / `manual` (host handles it; code releases on document completeness). A third "off" state already exists as `checkin_type=concierge` (automated check-in disabled entirely). |
| Manual mode assistance | **Assisted export**: Bedly still generates the per-booking Alloggiati tracciato `.txt` for the host to upload on the portal — same pattern as the existing ROS 1000 export. |
| Document wizard | Unchanged in both modes — guest data is needed for the schedina regardless of who submits it. |

## Design

### 1. Data model (new migration)

- `properties.compliance_mode text NOT NULL` with CHECK in (`'auto'`, `'manual'`).
- **Backfill preserves current behaviour exactly:** properties with complete Alloggiati credentials → `'auto'`; all others → `'manual'`. No behaviour change for anyone at deploy time.

### 2. Gate logic

- `releaseAccessCodeIfReady` / `requiredProviders`: the Alloggiati gate applies **only when `compliance_mode = 'auto'`** (credentials completeness remains a precondition, as today).
- In `manual` mode the access code releases on manifest completeness alone — identical to today's no-credentials path. The hourly retry cron and compliance host-alerts simply never trigger for manual-mode properties.
- Selecting `auto` in the UI is **disabled until credentials are complete**, with a hint — same pattern as the always-visible-but-disabled "Verifica connessione" button.

### 3. UI — Settings → Check-in (Alloggiati Web section)

Selector "Registrazione in Questura" with two options:

- **Automatica** — "Bedly invia la schedina alla Questura prima di rilasciare il codice d'accesso"
- **Manuale** — "Scarichi il file della schedina e lo carichi tu sul portale Alloggiati"

Disclaimer line below the selector: *"La registrazione degli ospiti in Questura è un obbligo di legge (art. 109 TULPS) entro 24 ore dall'arrivo, indipendentemente dalla modalità scelta."*

The section is always visible (the legal duty exists even with concierge check-in); the gate only affects the self check-in release path.

### 4. Manual mode — assisted export

In `CompliancePanel` (booking detail), a **"Scarica file Alloggiati"** button downloads the per-booking tracciato `.txt`:

- New endpoint `GET /api/manager/bookings/[id]/alloggiati-export` (ownership-checked), reusing `loadComplianceBooking` + `generateAlloggiatiTxt` — direct mirror of the existing ROS 1000 export.
- Shown in manual mode (and harmless to show in auto mode as a backup).
- No "I uploaded it" tracking — YAGNI for now.

### 5. Edge cases

- **Auto → manual** with pending failed submissions: the cron stops retrying (gate no longer applies); the code unblocks on manifest completeness. Already-sent compliance alerts remain historical records.
- **Manual → auto**: applies to future releases only; no retroactive submissions for already-released bookings.
- The manual host-override endpoint (`POST .../release-access`) is unchanged.
- `compliance_mode` is per-property (consistent with credentials, which are already per-property).

### 6. Testing

- **Unit:** gate logic (auto + creds → gated; manual → not gated; auto not selectable without creds), export endpoint (ownership check, tracciato content), migration backfill.
- **i18n:** EN/IT/DE/FR for all new strings.

## Out of scope

- Per-booking mode override (mode is per-property).
- "Mark as registered" tracking for manual uploads.
- ROS 1000 changes — its assisted export already exists and is unaffected.
