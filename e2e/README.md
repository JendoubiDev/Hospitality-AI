# E2E Test Suite

Playwright end-to-end tests for the Bedly booking widget. Two CI layers: **Layer A** (local Supabase, every PR) and **Layer B** (staging smoke, post-deploy).

---

## Running locally

### Prerequisites

- Docker or Colima running
- Supabase CLI installed (`brew install supabase/tap/supabase`)
- `pnpm` and Node 24

### 1 — Start local Supabase

```bash
supabase start
# Applies every migration in supabase/migrations/ automatically.
```

### 2 — Create the env file

Copy the example and fill in the keys printed by `supabase status`:

```bash
cp e2e/.env.e2e.example e2e/.env.e2e.local
supabase status -o env   # shows ANON_KEY, SERVICE_ROLE_KEY, API_URL
```

Map the output to the three Supabase vars in `.env.e2e.local`:

| `supabase status` key | `.env.e2e.local` key              |
|-----------------------|-----------------------------------|
| `API_URL`             | `NEXT_PUBLIC_SUPABASE_URL`        |
| `ANON_KEY`            | `NEXT_PUBLIC_SUPABASE_ANON_KEY`   |
| `SERVICE_ROLE_KEY`    | `SUPABASE_SERVICE_ROLE_KEY`       |

The full env contract is documented in `e2e/.env.e2e.example`.

### 3 — Seed fixtures

`global-setup.ts` auto-clears fixture bookings before each local run (prevents collisions on re-run), but you need to seed the property/room/guest rows once:

```bash
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f e2e/fixtures/seed.sql
```

### 4 — Build and start the app

Use a **production build** — `next dev` degrades over a long session and causes false flakes.

```bash
# Export env (note: use `next start -p 3000`, NOT `pnpm start -- -p 3000` which mangles args)
export $(grep -v '^#' e2e/.env.e2e.local | xargs)
export STRIPE_SECRET_KEY=sk_test_dummy   # any dummy sk_test_ value works for the webhook-only test
export E2E_OTP_BYPASS=true

pnpm build
node_modules/.bin/next start -p 3000 &
```

### 5 — Run the suite

```bash
pnpm e2e
```

To run a single spec: `pnpm e2e e2e/booking-unpaid.spec.ts`

---

## Environment contract

See `e2e/.env.e2e.example` for the full list of variables. Key ones:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Local Supabase API URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key (from `supabase status`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (direct DB writes in tests) |
| `E2E_OTP_BYPASS` | Enables dev OTP mode (see below) |
| `STRIPE_SECRET_KEY` | `sk_test_dummy` is enough for webhook-only test; a real `sk_test_` key un-skips the full pay-now flow |
| `STRIPE_WEBHOOK_SECRET` | Any string works locally (`whsec_e2e_local`) |
| `NEXT_PUBLIC_SITE_URL` | Must be `http://localhost:3000` |
| `GUIDE_TOKEN_SECRET` | Any string works locally |

---

## Architecture

### Layer A — CI suite (`e2e.yml`)

Triggered on every push to `main` and every PR. Spins up a local Supabase via Docker, seeds fixtures, builds the app, and runs all specs via Playwright's `webServer`.

**When to add a real `sk_test_` key:** add `STRIPE_TEST_SECRET_KEY` to repo secrets and change `e2e.yml` line 38 to `STRIPE_SECRET_KEY: ${{ secrets.STRIPE_TEST_SECRET_KEY || 'sk_test_dummy' }}`. This un-skips the full pay-now flow test (currently skips with the dummy key).

### Layer B — Staging smoke (`staging-smoke.yml`)

Triggered on push to `main`. Waits for staging to report the new commit SHA via `/api/health`, then runs 5 HTTP-level checks (no Playwright). Sends a Slack alert on failure.

**Manual setup checklist for staging smoke:**

| Where | What | Value |
|---|---|---|
| Repo secrets | `SMOKE_SECRET` | Same value as `SMOKE_SECRET` on Vercel Preview env |
| Repo vars | `SMOKE_PROPERTY_ID` | UUID of a real property on staging |
| Repo vars | `SMOKE_BOOKING_REF` | A permanent fixture booking ref on staging |
| Repo secrets | `SLACK_WEBHOOK_URL` | Incoming webhook URL for failure notifications |
| Vercel Preview env | `SMOKE_SECRET` | Any long random string (matched against `x-smoke-secret` header) |

### Spec files

| File | Scenarios | Description |
|---|---|---|
| `booking-unpaid.spec.ts` | 5 | OTP skip for verified guest, new guest OTP, wrong OTP, bank transfer IBAN page, terms gate + DB acceptance row |
| `booking-paynow.spec.ts` | 2 (1 skips without real Stripe key) | Simulated webhook confirms pending booking; full Stripe checkout redirect |
| `booking-regressions.spec.ts` | 5 | Single-room party size guard, extra-adult fee, mid-flow reload, confirmation total (#316) |
| `cancel.spec.ts` | 2 | Full-refund branch (far-future check-in); no-refund branch (same-day check-in) |

Both **desktop** and **mobile** projects run each scenario, for a total of **28 passed / 2 skipped** (the 2 skips are the `full pay-now flow` test × 2 projects, absent a real `sk_test_` key).

---

## Fixtures — regression museum

`e2e/fixtures/seed.sql` seeds two properties and two rooms with fixed UUIDs (all starting `e0000000-`):

| Room | UUID suffix | Price | Max guests | Notes |
|---|---|---|---|---|
| E2E Single | `...00b1` | €80/night | 1 | Used by party-size + pay-now specs |
| E2E Double | `...00b2` | €100/night (base 2 guests) | 4 | Extra-adult fee (+€20) at ≥ 3 guests |

A pre-verified guest (`e2e-verified@test.bedly.io`, `phone_verified=true`) is seeded as `...00c1`. Using it in unpaid flows short-circuits the OTP block.

The seed is **idempotent** (fixed UUIDs + `ON CONFLICT DO NOTHING`). UUIDs use RFC-4122 v4 format (version nibble `4`, variant nibble `8`) because the booking POST validates `room_id` via Zod's `z.string().uuid()`.

---

## E2E_OTP_BYPASS contract

When `E2E_OTP_BYPASS=true`:

- The OTP send route returns `{ dev_mode: true }` without calling Twilio.
- The OTP verify route accepts `000000` as the magic code.
- The 60-second per-phone dedup window is disabled.
- Phone rate limits are bypassed.

**Double-locked off Vercel production:** the server guard checks both `E2E_OTP_BYPASS === "true"` AND `process.env.VERCEL_ENV !== "production"`. It is impossible to activate bypass on `bedly.io`.

---

## Wave 2 — stay portal / check-in wizard

### Spec files

| File | Scenarios | Description |
|---|---|---|
| `checkin.spec.ts` | 3 (×2 projects = 6 runs, but wizard scenarios skip on desktop) | Happy path (manifest complete → access code visible), host-review soft-fail (DIDIT_API_KEY unset → face_verified=false → status=review), bad-token 404 |
| `checkin-states.spec.ts` | 3 (×2 projects = 6 runs) | Companion upload locks the companion slot, edit-after-pre-check-in is blocked on locked manifest, compliance lock clears when final guest submits |

**Total for Wave 2:** 6 scenarios × desktop+mobile = 12 runs. 6 of those runs are the wizard specs on **desktop**, which are intentionally skipped because the check-in wizard is mobile-only by design — `RequirePhone` renders a QR-code screen on desktop viewport. The 6 desktop skips are not flakes; they are correct.

### `E2E_EXTRACT_BYPASS` contract

When `E2E_EXTRACT_BYPASS=true`:

- `extractDocumentFields()` in `src/lib/ai/extract-document-fields.ts` returns a canned OCR payload (name, birthdate, document number, nationality) deterministically without calling the Anthropic API.
- This means the AI key (`ANTHROPIC_API_KEY`) does not need to be set for check-in wizard tests.
- The bypass is **double-locked off production**: the guard checks both `E2E_EXTRACT_BYPASS === "true"` AND `process.env.VERCEL_ENV !== "production"`. It cannot be activated on `bedly.io`.
- A dedicated contract test (`src/lib/ai/extract-document-fields.test.ts`) verifies both branches: bypass returns the canned object, the live path calls the Anthropic SDK.

### Fake-media camera flags

The Playwright desktop and mobile projects both pass these Chromium flags in `launchOptions`:

```
--use-fake-device-for-media-stream
--use-fake-ui-for-media-stream
```

These make `getUserMedia()` / `MediaRecorder` resolve with a synthetic black-frame stream instead of prompting for camera permission. Required by the selfie-video capture in `VideoSelfieCapture` (Step 2 of the check-in wizard). Without them the wizard tests would hang waiting for the camera permission dialog.

### DIDIT_API_KEY stays unset

`DIDIT_API_KEY` is intentionally absent from the CI E2E environment (and from `.env.e2e.local`). Scenario 2 (`host-review soft-fail`) depends on Didit returning a null/error response, which causes `face_verified=false` and `status=review` — the expected outcome of that test. Setting a real API key would make scenario 2 attempt a live liveness check and break determinism.

---

## Wave 3 — manager dashboard core

### Auth model: demo-login + storageState

Wave 3 tests run as a real authenticated host session — the same session path a manager uses in production. The authentication flow works in two Playwright projects:

1. **`setup` project** (`e2e/auth.setup.ts`) — runs once before all `manager` specs. Uses `POST /api/auth/demo-login` (the app's existing demo-sandbox login route) to sign in with the owned-host fixture. Saves the resulting browser storageState (cookies + localStorage) to `.playwright/auth/manager.json`. Also suppresses the welcome tour and onboarding checklist (`localStorage` keys written before save) so they never obscure dashboard elements in tests.

2. **`manager` project** — all `e2e/manager.spec.ts` scenarios load from the saved storageState and skip the login step entirely. **Desktop-only** (`viewport: { width: 1280, height: 800 }`): the manager dashboard has a sidebar nav and data tables that are more stable to assert on than the mobile bottom-tab layout; the manager spec does not run in the mobile project.

### Owned-host fixture

`e2e/fixtures/seed.sql` includes a block that registers an owned-host record used exclusively by Wave 3:

- Supabase auth user seeded directly in `seed.sql` via a raw INSERT into `auth.users` + `auth.identities`. All token/string columns must be `''` (not NULL) — GoTrue v2's `generate_link` admin endpoint scans them as non-nullable strings and returns `"Database error finding user"` on any NULL. The identities row must use the user's UUID as `provider_id` (not the email address) to match GoTrue v2's internal lookup. `global-setup.ts` also calls `admin.createUser()` as a fallback for interactive local use, tolerating the "duplicate email" error.
- The seed adds a `demo_access_codes` row so `demo-login` resolves the account, and an owned `properties` row pointing to the auth user's `id`.
- Fixed UUIDs (all starting `e0000000-00f0-`) ensure the setup is idempotent across re-runs.

### Rate-limit bypass in demo-login

`POST /api/auth/demo-login` has an IP-based rate limiter. Running the full suite twice back-to-back without a delay would hit it and fail auth setup on the second run. The `isE2ERateLimitBypass()` helper (`src/lib/rate-limit.ts`) disables only the per-IP limit when `E2E_RATE_LIMIT_BYPASS=true` in the environment. It is **double-locked off Vercel production**: the guard checks `E2E_RATE_LIMIT_BYPASS === "true"` AND `process.env.VERCEL_ENV !== "production"`. The route itself returns 404 in production via the existing host guard (`E2E_HOST` env var absent). Combined: triple-safe — the bypass cannot activate on `bedly.io`.

### Spec file

| File | Scenarios | Description |
|---|---|---|
| `manager.spec.ts` | 6 | login→home shows owned property name; unauthenticated redirect to /login; manual booking creation persists + appears in list; booking action confirmed→checked-in; property settings save + survives reload; bookings list shows seeded bookings and status filter narrows them |

**Total for Wave 3:** 6 scenarios, desktop project only = **6 passed / 0 skipped**. Together with Waves 1 and 2 the full suite is **43 passed / 6 skipped** (the 6 skips are Wave 1/2 `full pay-now flow` × 2 projects and Wave 2 wizard specs on desktop).

### Seeded bookings date constraint

The manual-booking spec creates bookings with check-out dates in the future. The status-filter spec relies on `confirmed` bookings seeded in `seed.sql`. Checkout dates are capped to the present + 2 years to pass the app's server-side checkout-date validation (`z.string().refine(d => d <= maxDate)`). If you regenerate seed dates, keep them within that window.

---

## Quarantine rule

A test failing **twice in a row** without a code cause (i.e., the app is correct but the test is flaky) **must** be marked `test.fixme(true, "flake: #<issue>")` and a tracking issue filed within 24 hours. A red-but-silently-ignored suite is worse than no suite.
