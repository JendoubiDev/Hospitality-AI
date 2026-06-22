# Spec — E2E Wave 3: manager dashboard core

**Date:** 2026-06-09
**Origin:** Wave 1 (guest booking) and Wave 2 (stay portal / check-in) shipped. Wave 3 is the final roadmap wave: the authenticated host surface — the manager dashboard's core loop (log in → create a booking → act on it → configure the property → view bookings). It's where the host lives daily, and where the save-pattern bugs of Session 7 and the compliance-mode/settings churn happened. Unlike Waves 1–2 (token/no-auth), it introduces an authenticated session — the key new infra.

## Decision

Extend the Playwright foundation to cover the manager core. Auth uses the app's own `demo-login` path captured into a Playwright `storageState`; the manager specs reuse that session.

## Auth model: `demo-login` + storageState

`/api/auth/demo-login` (`src/app/api/auth/demo-login/route.ts`) is `localhost`-guarded (`isStagingHost` accepts `localhost`/`127.0.0.1`/`.vercel.app`; production 404s). It looks up an `(email, code)` pair in `demo_access_codes`, mints a Supabase magiclink OTP via the admin `generate_link` API, and **verifies it server-side** (`supabase.auth.verifyOtp`) → sets genuine `sb-*` session cookies. That is the real session-establishment path, indistinguishable from a logged-in host.

- A Playwright **auth-setup project** (a `*.setup.ts` wired as a `dependency`) runs once: navigates a context, POSTs to `/api/auth/demo-login` with the seeded `(email, code)`, and saves the resulting cookies to `e2e/.auth/manager.json` via `storageState`.
- Manager specs set `use: { storageState: "e2e/.auth/manager.json" }` → every test starts authenticated. The unauthenticated-guard scenario uses a separate `storageState: undefined` context.
- Bonus: this exercises the real `demo-login` route, so the manager E2E also guards that login path.

## Fixtures (authenticated, additive)

Wave 1/2 fixtures (E2E Hotel, null owner) are untouched — they serve the guest path. Wave 3 adds **owned** fixtures to `e2e/fixtures/seed.sql` (idempotent, fixed UUIDs, `e0000000-…` prefix):
- An `auth.users` host row (fixed UUID `e0000000-0000-4000-8000-00000000d001`, email `e2e-host@test.bedly.io`). Local Supabase allows direct insert into `auth.users`; set the minimal NOT NULL columns (`id`, `email`, `aud`, `role`, `encrypted_password` may be required — verify against the local `auth.users` schema; a magiclink user needs no password but the column may be NOT NULL with a default). If direct insert is fragile, seed the user via the admin API in a one-time `global-setup` step instead — decide at plan time after inspecting `\d auth.users`.
- A `demo_access_codes` row: `email='e2e-host@test.bedly.io'`, `code='123456'`, `auth_user_id=<host>`.
- A host-owned property "E2E Manager Hotel" (`owner_user_id=<host>`) + a room. Manager routes gate on ownership (`requireAuth()` + `getOwnedPropertyIds()` in e.g. `/api/bookings/manual`), so the property MUST be owned by the host.
- A handful of seeded bookings on that property in mixed statuses (for the list/filter + action scenarios), seeded per-test via `dbQuery` where a clean state matters (like the cancel/checkin specs), static where shared reads suffice.

## Scenarios (6)

| # | Scenario | Asserts |
|---|----------|---------|
| 1 | **Login → home** — auth-setup established the session; visit `/manager/home` | home renders; the owned "E2E Manager Hotel" is shown (proves session + ownership scope) |
| 2 | **Auth guard** — `/manager/bookings` in a no-storageState context | redirected to `/login` |
| 3 | **Manual booking** — `/manager/bookings/new` → fill room/dates/guest/total → submit | a `bookings` row persists for the owned property with the right `adults`/`children`; it appears in the bookings list |
| 4 | **Booking action** — open a seeded `pending` booking → Confirm (or Check-in) | `bookings.status` transitions (e.g. `pending → confirmed`) and the UI reflects it |
| 5 | **Property settings save** — Settings → edit a field (house rules / WiFi) → Save → reload | the value persists in `properties.settings` and survives reload (the save-pattern surface) |
| 6 | **Bookings list + filter** — seeded mixed-status bookings | the list shows them; a status filter narrows the set correctly |

## Out of scope (candidate Wave 3b)

Multi-property scope switching, tasks board, team/collaborator RBAC, compliance export (Alloggiati/Meldeschein), calendar drag/resize, stats. Wave 3 covers the core host loop only, for a reviewable PR.

## Reuse & new files

- Reuses: local-Supabase-Docker CI (Layer A), `e2e/helpers/db.ts`, `global-setup`, the `E2E_OTP_BYPASS` / `E2E_EXTRACT_BYPASS` / rate-limit bypasses already on main.
- New: `e2e/manager.setup.ts` (login → storageState), `e2e/helpers/manager.ts` (seed owned fixtures + booking helpers + nav), `e2e/manager.spec.ts` (the 6 scenarios). `playwright.config.ts` gains a `setup` project + a `manager` project depending on it with the storageState.
- `.gitignore`: add `e2e/.auth/` (the saved session is a per-run artifact).
- CI env already has the supabase keys + `NEXT_PUBLIC_SITE_URL`; demo-login needs `SUPABASE_SERVICE_ROLE_KEY` (present) and the local auth admin endpoint (`NEXT_PUBLIC_SUPABASE_URL` → local). No new env vars.

## Production-code touch

None assumed up front. As in Waves 1–2, if driving the real manager UI surfaces a genuine bug (a broken form field, an ownership-gate edge, a save that doesn't persist), it gets fixed minimally in-branch with a contract test and called out at PR review — that discovery is the point of the suite.

## Risks / mitigations

- **`auth.users` direct seed fragility:** the local GoTrue `auth.users` schema may have NOT NULL columns without defaults (e.g. `instance_id`, `aud`, `confirmation_token`). Mitigation: inspect `\d auth.users` at plan time; if a raw INSERT is brittle, mint the user once via the Supabase admin API (`auth.admin.createUser`) in `global-setup` instead — more robust, and matches how demo-login already calls admin APIs.
- **storageState staleness:** the saved session is regenerated each run by the setup project (depends-on ordering), and `e2e/.auth/` is gitignored — no stale cookie committed.
- **Session/RLS scope leaks:** scenario 1 asserts the OWNED property shows (not the guest-path E2E Hotel), proving ownership scope is applied — a real guard against an RLS regression.
- **Concurrent-session conflicts:** implement in an isolated git worktree; merge latest main before PR (Waves 1–2 both needed a main-merge for composition).
