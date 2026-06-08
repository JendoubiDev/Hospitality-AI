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

## Quarantine rule

A test failing **twice in a row** without a code cause (i.e., the app is correct but the test is flaky) **must** be marked `test.fixme(true, "flake: #<issue>")` and a tracking issue filed within 24 hours. A red-but-silently-ignored suite is worse than no suite.
