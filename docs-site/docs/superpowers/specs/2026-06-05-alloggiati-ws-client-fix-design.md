# Spec — Fix the Alloggiati Web SOAP client (real WS contract)

**Date:** 2026-06-05
**Origin:** Pilot host Nadia configured her real Alloggiati Web (Questura) credentials and "Verifica connessione" failed. Investigation found the SOAP client was written without the real WSDL and is structurally wrong — Alloggiati submission in production has likely never worked.

## Problem

`src/lib/compliance/alloggiati-api.ts` does not match the Alloggiati Web Web Service contract. Three structural bugs:

1. **Auth missing the WsKey.** The real op is `GenerateToken(Utente, Password, WsKey)` → a session `token`. Our `generaToken(Utente, Password)` omits the **WsKey** (a long key the host generates in the Alloggiati portal under *Gestione Certificati / Chiave Web Service*) and treats the returned token as if it were "the wsKey". We don't store, collect, or send a WsKey at all (`properties` has only `alloggiati_ws_user` + `alloggiati_ws_password`).
2. **Token passed as `<Utente>` on Send/Test.** `sendSchedule`/`testSchedule` send `<tns:Utente>${token}</tns:Utente>` (`alloggiati-api.ts:101,126`). The real `Test`/`Send` ops take `(Utente, token, ElencoSchedine)` — the username and the token are separate parameters.
3. **Wrong payload shape.** We base64-encode the whole `.txt` into a `<Content>` field. The real ops take `ElencoSchedine` — an array of fixed-width schedina strings, one per guest.

The schedina records themselves (`generateAlloggiatiTxt` → `buildRecord`, fixed-width Alloggiati tracciato) appear correct; only their packaging (base64 blob vs string array) is wrong.

**Goal:** rewrite the Alloggiati SOAP client to the real WS contract, collect the WsKey, and surface raw Alloggiati errors to the UI so the connection/dry-run can be validated live against the production endpoint (we have no WSDL).

## Constraints (from brainstorming)

- **No official WSDL/manual available** → the contract is implemented from documented Alloggiati WS knowledge and **validated live** against the real endpoint via "Verifica connessione" + "Prova invio". Expect 1–2 live iteration cycles. **Strong raw-error surfacing is a first-class requirement**, not an afterthought.
- **Alloggiati only** this round. ROS 1000 is separate (and Nadia is in Lombardy, so ROS doesn't apply to her).
- We must NOT paste real Questura credentials into tooling/logs; live validation is done by the host through the app UI.

## Target contract (Alloggiati Web WS — documented)

Endpoint `https://alloggiatiweb.poliziadistato.it/PortaleAlloggiati/Service.svc`, SOAP 1.1, namespace `AlloggiatiService`, SOAPAction `AlloggiatiService/IAlloggiati/<Method>`.

- `GenerateToken(Utente, Password, WsKey)` → result carrying `token` (string) + `issued`/`expires` + an `esito`/error detail. WsKey is an INPUT.
- `Test(Utente, token, ElencoSchedine)` → per-row validation result (`dettaglioErrore` / `ErroreDettaglio` per schedina); registers nothing.
- `Send(Utente, token, ElencoSchedine)` → registers; returns the receipt/esito.
- `ElencoSchedine` is `ArrayOfString` — `<ElencoSchedine><string>{schedina}</string>…</ElencoSchedine>` (one fixed-width record per guest).

> The exact element/namespace names + response field names are best-effort; the design isolates SOAP construction + parsing so they can be tweaked during live validation without touching the orchestration.

## Architecture

Keep the rewrite inside `src/lib/compliance/alloggiati-api.ts` (the existing client), plus the schema + settings UI for the WsKey, plus error-surfacing through the two existing endpoints (`/api/settings/alloggiati/test`, `/api/manager/bookings/[id]/compliance-test`). The release-access submit path (`submitAlloggiatiForBooking`) keeps its signature shape but reads the WsKey and uses the corrected flow.

### Data model

Migration `095_alloggiati_ws_key.sql`: `ALTER TABLE properties ADD COLUMN IF NOT EXISTS alloggiati_ws_key TEXT;`. The "Alloggiati configured" predicate becomes user AND password AND ws_key.

### Client (`alloggiati-api.ts`) rewrite

- `generateToken(utente, password, wsKey): Promise<string>` — calls `GenerateToken` with the three inputs; parses + returns the session `token`; throws/returns a typed error carrying the raw Alloggiati `esito` description on failure.
- `buildSchedineForBooking(bookingId, admin): Promise<string[]>` — reuse the existing booking-fetch + `generateAlloggiatiTxt`, then split the buffer on `\r\n` into the schedina string array (drop empties). Preserves the existing IT-born skip + validation behaviour.
- `testSchedine(utente, token, schedine[]): Promise<{ ok, rowErrors[] }>` — `Test` op; parses per-row errors.
- `sendSchedine(utente, token, schedine[]): Promise<{ ref }>` — `Send` op; parses the receipt id.
- `testAlloggiatiCredentials(utente, password, wsKey): Promise<{ ok, error? }>` — `generateToken` only; `error` carries the raw Alloggiati message.
- `testAlloggiatiSubmission(bookingId, utente, password, wsKey, admin)` — token → buildSchedine → `testSchedine`; returns `{ ok, rowErrors, error? }`.
- `submitAlloggiatiForBooking(bookingId, propertyId, utente, password, wsKey, admin): Promise<SubmitResult>` — token → buildSchedine → `sendSchedine` → record success/failure in `compliance_submissions`; idempotent short-circuit unchanged; on failure the SubmitResult `error` carries the raw Alloggiati message.

The SOAP envelope builder + tag extraction (`soapCall`, `extractTag`, `extractAllTags`) stay, adjusted for the new method bodies + an `ArrayOfString` serialiser helper.

### Callers updated for the WsKey

- `/api/settings/alloggiati/test` route: read `alloggiati_ws_key` (with user+password) and pass to `testAlloggiatiCredentials`; return the raw `error` to the UI.
- `/api/manager/bookings/[id]/compliance-test` route: pass the WsKey to `testAlloggiatiSubmission`.
- `src/lib/checkin/release-access.ts` (`submitAlloggiatiAsync`/the gate call): read `property.alloggiati_ws_key` and pass it; the `requiredProviders`/gate logic gates Alloggiati on user AND password AND ws_key being set.

### Settings UI

Add a "Chiave Web Service" input to the Alloggiati block in `src/app/manager/settings/property/page.tsx` (alongside user/password), persisted via the existing property save (`PUT /api/property` + the property update schema gains `alloggiati_ws_key`). The "Verifica connessione" button is enabled once user+password+wskey are filled and shows the raw Alloggiati result (✓ or the exact error text). Add a hint linking the concept to the portal's "Gestione Certificati".

### Error surfacing (first-class)

Every failure path returns the raw Alloggiati `esito` description / SOAP fault string (not a generic "failed"). `testAlloggiatiCredentials.error`, `testAlloggiatiSubmission.error`/`rowErrors`, and `SubmitResult.error` all carry it. The settings test endpoint + compliance-test endpoint pass it through verbatim to the UI. This is what makes the live iteration loop fast.

## Testing

- **Unit (mocked `fetch`):** assert the OUTGOING envelope — `GenerateToken` includes `<WsKey>`; `Test`/`Send` include `<Utente>` + `<token>` (distinct) + `<ElencoSchedine><string>…` (array, one per guest, NOT base64). And the INCOMING parse — token extracted from a documented `GenerateToken` response; per-row errors extracted from a documented `Test` response; raw error surfaced on `esito != OK`.
- **buildSchedineForBooking:** given a booking, returns one schedina string per non-skipped guest (split on CRLF), preserving the IT-born skip.
- **Live (host-driven):** Nadia enters the WsKey → "Verifica connessione" → raw result visible → iterate envelope/parsing until `esito=OK` → "Prova invio" (Test) on a real foreign-guest booking → then a real Send.

## Files (anticipated)

- `supabase/migrations/095_alloggiati_ws_key.sql` (create).
- `src/lib/compliance/alloggiati-api.ts` (rewrite auth + send/test + payload + error surfacing).
- `src/lib/compliance/__tests__/alloggiati-api.test.ts` (update/extend for the new contract).
- `src/lib/validations.ts` + `src/app/api/property/route.ts` (accept `alloggiati_ws_key` on the property update).
- `src/app/manager/settings/property/page.tsx` (WsKey field + Verifica connessione raw error).
- `src/app/api/settings/alloggiati/test/route.ts` (pass wskey + surface raw error).
- `src/app/api/manager/bookings/[id]/compliance-test/route.ts` (pass wskey).
- `src/lib/checkin/release-access.ts` (read + pass `alloggiati_ws_key`; gate includes wskey).

## Out of scope

- ROS 1000 client (separate; mostly out — but mirror the WsKey lesson if it also needs a 3rd credential).
- Token caching / reuse across operations (fetch fresh per operation).
- The schedina FIELD format (`buildRecord`) — assumed correct; live `Test` reveals row-level errors, fixed separately if needed.
- Collecting the ISTAT comune for Italian-born guests (still skipped → manual).

## Risks

- **No WSDL** → method/namespace/response names are best-effort; mitigated by isolating SOAP construction/parsing + first-class raw-error surfacing + the live loop.
- Live validation hits the **production** Questura endpoint. `GenerateToken` and `Test` register nothing (safe); only `Send` registers — do the first real `Send` deliberately with a genuine check-in.
