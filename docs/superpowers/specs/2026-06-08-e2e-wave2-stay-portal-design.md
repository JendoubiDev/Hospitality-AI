# Spec — E2E Wave 2: stay portal / check-in wizard

**Date:** 2026-06-08
**Origin:** Wave 1 (`docs/superpowers/specs/2026-06-06-playwright-e2e-foundation-design.md`) shipped the guest booking path. Wave 2 is the next roadmap wave: the post-booking guest surface — the stay portal and the check-in wizard (manifest + document upload + consent), which is the compliance core (TULPS Art. 109 / Alloggiati / Meldewesen). It carries real risk: it's guest-facing, runs unattended, and a regression silently blocks check-in or compliance. Like Wave 1, it gets its own spec → plan → PR.

## Decision

Extend the Wave 1 Playwright foundation to cover the stay portal + check-in wizard. Reuse everything: local-Supabase-Docker CI (Layer A), the staging smoke pack (Layer B), `e2e/helpers/db.ts`, `global-setup` teardown, the seed "regression museum". Add one new test bypass and one Playwright config tweak.

## Auth model (no new login)

The stay portal authenticates via **HMAC guide token** — `generateGuideToken(bookingId)` / `validateGuideToken(bookingId, token)` in `src/lib/guide-token.ts`, signed with `GUIDE_TOKEN_SECRET` (already in the E2E env contract). Tests mint a token in-process for a seeded booking and pass it as `?token=`. No session, no login — Wave 3 handles the authenticated manager surface separately.

## New bypass: `E2E_EXTRACT_BYPASS`

The wizard's `extract-doc` step (`src/app/api/stay/[bookingId]/extract-doc/route.ts`) calls `extractDocumentFields()` (`src/lib/ai/extract-document-fields.ts` → Claude Vision via `aiProviderManager`). CI has no AI key and AI output is nondeterministic.

Add a deterministic bypass, **same double-locked pattern as `E2E_OTP_BYPASS`** (active only when `E2E_EXTRACT_BYPASS === "true"` AND `VERCEL_ENV !== "production"`): at the top of `extractDocumentFields()`, when the bypass is active, return a fixed canned result (name "E2E DOCUMENT", DOB, doc number, nationality, confidence "high") instead of calling the AI. The function already soft-fails to all-null on AI error; the bypass replaces that null path with deterministic data so the verify step pre-fills predictably.

- **Didit (liveness/face-match) is NOT bypassed** — it already soft-fails to `verdict: "review"` without `DIDIT_API_KEY`. That soft-fail IS a tested scenario (#2 below), so we leave it.
- The companion `/api/guest-doc/[token]/extract` route uses the same `extractDocumentFields()` — one bypass covers both.
- Production behaviour is untouched (the bypass is inert without the env flag, which is never set on Vercel production).

## Selfie / camera

The selfie step (`Step1bSelfie.tsx`) uses `getUserMedia` + `MediaRecorder` (3-sec video → JPEG frame). Drive it with Chromium's fake-media flags in `playwright.config.ts` launch args: `--use-fake-device-for-media-stream` + `--use-fake-ui-for-media-stream`. `getUserMedia`/`MediaRecorder` then run headlessly on a synthetic stream (no permission prompt), producing an uploadable blob. The synthetic video isn't a real face, but that's fine — the AI extract is bypassed (canned) and Didit soft-fails to review, so the blob only needs to exist and upload. No mocking.

## Scenarios (6)

| # | Scenario | Asserts |
|---|----------|---------|
| 1 | **Single-guest happy path** — portal via token → wizard: upload doc fixture → selfie (fake camera) → verify (OCR pre-filled from bypass) → consent → save → success | `booking_guests` row created with the canned fields; `bookings.precheckin_completed_at` set; `booking_guests.extracted_fields` persisted |
| 2 | **Didit-less → host review** — no `DIDIT_API_KEY` (CI default) | `booking_guests.face_verified = false` — proves the soft-fail "awaiting host review" path the pilot relies on |
| 3 | **Bad / expired token** — portal with an invalid token | 401 / error card; no booking data rendered |
| 4 | **Multi-guest companion** — booking with 2 adults; booker completes main wizard, companion uploads via `/guest-doc/[token]` | both `booking_guests` rows complete; manifest reflects both |
| 5 | **Edit after pre-check-in** — `precheckin_completed_at` already set on the booking | wizard re-enters pre-filled at the verify step; idempotent re-submit (no duplicate `booking_guests` rows) |
| 6 | **Compliance lock** — a `compliance_submissions{success:true}` row exists for the booking | wizard shows the locked state; manifest edit unavailable |

OCR pre-fill folds into #1's assertions (not a standalone test). Real-Didit auto-approval (`face_verified=true`) stays out — covered by the #293 staging E2E + unit tests.

## Fixtures & helpers

- **Seed** (`e2e/fixtures/seed.sql`): the existing E2E Hotel + verified guest are reused. Per-booking rows (a confirmed future booking the portal reads; the companion's `booking_guests` row with a `doc_upload_token`) are seeded **per-test via `dbQuery`** (like the cancel spec) for isolation, not baked into the static seed. Far-future check-in dates (`CURRENT_DATE + 200`-style) to avoid the room+dates exclusion constraint shared with the widget specs.
- **Helpers** (`e2e/helpers/checkin-flow.ts`, new): `mintGuideToken(bookingId)` (calls `generateGuideToken` — importable in the test process), `seedConfirmedBooking(...)`, wizard step drivers (`uploadDoc` via `setInputFiles`, `captureSelfie`, `fillVerify`, `consent`). A tiny doc-image fixture (`e2e/fixtures/sample-id.jpg`, a 1×1 or small placeholder — content irrelevant since OCR is bypassed).
- Reuse `e2e/helpers/db.ts` for `booking_guests` / `bookings` / `compliance_submissions` assertions.

## CI / config changes

- `playwright.config.ts`: add the two fake-media Chromium flags to both projects' `launchOptions.args`.
- `e2e.yml` + `.env.e2e.example`: add `E2E_EXTRACT_BYPASS=true` to the server env (alongside `E2E_OTP_BYPASS`). `DIDIT_API_KEY` stays unset (scenario #2 depends on it).
- A unit test pinning the `E2E_EXTRACT_BYPASS` contract (canned when set + non-prod; real path otherwise), mirroring the OTP-bypass contract test.

## Out of scope

- AI concierge chat + digital-guide content (`/guide/[bookingId]`).
- Real liveness/face-match auto-approval (needs a real Didit key).
- The manager-side review queue / host face-verify (Wave 3 — authenticated).
- Document back-side OCR specifics (the bypass returns one canned shape).

## Risks / mitigations

- **Fake-camera flakiness:** `MediaRecorder` on a synthetic stream can vary by Chromium version. Mitigation: keep the selfie assertion to "a blob was produced + step advanced", not video specifics; if it flakes, gate the selfie step behind a short explicit wait, and quarantine per the Wave 1 rule (fix-or-fixme + issue within 24h).
- **Wizard step-order drift:** the wizard's `?step=` state machine may change. Helpers centralize selectors (one place to fix), same as Wave 1's booking-flow helper.
- **Concurrent-session conflicts:** implement in an isolated git worktree.
