# Spec — ROS 1000 assisted export (replace broken auto-submit)

**Date:** 2026-06-05
**Origin:** While preparing to test ROS 1000, we found the regional tourist-flow system (Ross1000 / ex Turismo 5) is accessed by hosts via **SPID/CIE** (personal digital identity) — there is no server-to-server credential a host can hand over. Machine integration exists only via the Region's **ARPA OAuth2/OIDC** infrastructure (accredited integrators), which is heavy and not pilot-ready. Our existing `ros1000-api.ts` uses a `Login(user, password)` SOAP flow that does not match reality and has never worked.

## Decision (from brainstorming)

Automated ROS submission is **not feasible** with SPID. Replace it with an **assisted export**: Bedly generates the standard schedine tracciato file; the host uploads it manually to their region's Ross1000 portal after logging in with SPID. This works for any region (the file is the standard tracciato), needs no accreditation, and removes dead code.

- **Granularity:** per-booking export (one file per booking, mirroring the Alloggiati per-arrival model). Period/date-range batch export is a possible follow-up, out of scope here.
- **File format:** reuse the existing `generateAlloggiatiTxt` tracciato as the base (the prior ROS code already reused it). Refine only if the Ross1000 portal rejects it (verified live).
- **National vs regional:** Alloggiati Web (police, national) stays the only **automated** channel. Regional reporting becomes assisted-export.

## Scope

### Remove (dead SPID-based auto-submit)

- Delete `src/lib/compliance/ros1000-api.ts` (the `Login` / `InviaSchedula` SOAP client + `submitRos1000ForBooking`).
- Delete `src/app/api/settings/ros1000/test/route.ts` (the "Verifica connessione" endpoint — no WS auth exists).
- `src/lib/checkin/release-access.ts`: remove the `submitRos1000*` call/helper and the `providers.includes("ros1000")` branch; ROS no longer participates in the access-code gate. Drop the now-unused `ros1000_*` columns from the booking-fetch select.
- `src/lib/checkin/compliance-gate.ts`: remove `"ros1000"` from `requiredProviders` (ROS must never gate the access-code release now) and the `ros1000_*` fields from `ProviderCreds`. The `Provider` type drops `"ros1000"` (Alloggiati is the only gating provider).
- `src/app/manager/settings/property/page.tsx`: remove the ROS 1000 credentials block (ws_user, ws_password, structure_code inputs + the "Verifica connessione" button + related state). The DB columns (`ros1000_ws_user/_password/_structure_code`, migration 079) are left in place but deprecated/ignored — no migration to drop them now.

### Add (assisted export)

- `src/lib/compliance/booking-data.ts` (new): extract `loadComplianceBooking(bookingId, admin): Promise<ComplianceBooking>` — the booking + booking_guests fetch and mapping to the `ComplianceBooking` shape that `generateAlloggiatiTxt` consumes. Today this logic lives privately inside `alloggiati-api.ts` (`buildTxtForBooking`); extract it so both the Alloggiati submit and the ROS export share ONE source of truth (DRY).
- `src/lib/compliance/alloggiati-api.ts`: `buildTxtForBooking` (and `buildSchedineForBooking`) call `loadComplianceBooking` instead of the inline fetch.
- `src/app/api/manager/bookings/[id]/ros1000-export/route.ts` (new): `GET`, manager-auth + ownership-checked (mirror the compliance/compliance-test routes). Loads the booking via `loadComplianceBooking`, calls `generateAlloggiatiTxt`, and returns the `content` buffer as a file download:
  - `Content-Type: text/plain; charset=utf-8`
  - `Content-Disposition: attachment; filename="ross1000-<booking_ref>.txt"`
  - If `generateAlloggiatiTxt` reports validation errors (missing fields), still return the file but include an `X-Validation-Warnings` header / or return 422 with the errors when the file would be empty — pick: return the file always; surface row-validation issues to the host via the UI dry-run path is Alloggiati-only, so here just return whatever records are complete and let the host see the file. (If zero complete records → 422 with the missing-field list.)
- `src/components/manager/CompliancePanel.tsx`: add a **"Scarica file Ross1000"** button (DS `Button`, secondary) that triggers the download from the export endpoint. Show it for self-checkin bookings (where guest data exists). Add a one-line hint: "Caricalo sul portale della tua regione (login SPID)."

## Architecture / data flow

```
Host → booking detail → "Scarica file Ross1000"
  → GET /api/manager/bookings/[id]/ros1000-export  (auth + ownership)
  → loadComplianceBooking(bookingId)  → generateAlloggiatiTxt  → tracciato .txt
  → browser download → host uploads to their region's Ross1000 portal (SPID)
```

No external calls, no submission record (it's a manual handoff). `compliance_submissions` is untouched (Alloggiati still records there; ROS no longer writes anything).

## Error handling / edge cases

- Ownership: non-owner → 403 (same guard as the compliance routes).
- Italian-born guests: `generateAlloggiatiTxt` already validates/handles them; the export includes whatever the generator produces (the host sees + fixes on the portal). No IT-born hard-block on export (it's a draft for manual upload, not a live submission).
- Zero complete guest records → 422 with the list of missing fields, so the host knows to complete the manifest first.
- ROS columns left in DB: harmless; a future cleanup migration can drop them.

## Testing

- `loadComplianceBooking`: unit test — maps a booking + booking_guests into the `ComplianceBooking` shape (mock admin).
- `ros1000-export` route: 403 non-owner; 200 + `text/plain` + `Content-Disposition` for owner with a complete guest; 422 when no complete records.
- `requiredProviders`: ROS no longer returned (update the existing gate test — the "both" case becomes Alloggiati-only).
- Full suite green after the `ros1000-api.ts` deletion (confirm no dangling imports).

## Files

- Delete: `src/lib/compliance/ros1000-api.ts`, `src/app/api/settings/ros1000/test/route.ts`.
- Create: `src/lib/compliance/booking-data.ts` (+ test), `src/app/api/manager/bookings/[id]/ros1000-export/route.ts` (+ test).
- Modify: `src/lib/compliance/alloggiati-api.ts` (use `loadComplianceBooking`), `src/lib/checkin/compliance-gate.ts` (+ test), `src/lib/checkin/release-access.ts` (+ test), `src/components/manager/CompliancePanel.tsx`, `src/app/manager/settings/property/page.tsx`, `src/lib/i18n/translations.ts`, `CLAUDE.md`.

## Out of scope

- Period/date-range batch export.
- ARPA OAuth2/OIDC accreditation for real auto-submit (strategic, separate track).
- Dropping the `ros1000_*` DB columns (deprecate now, drop later).
- Region detection / per-region file variants (the standard tracciato is region-agnostic; refine only if a region rejects it).
- Lombardy-specific portal specifics (the export is generic; the host uploads to whatever portal their region uses).
