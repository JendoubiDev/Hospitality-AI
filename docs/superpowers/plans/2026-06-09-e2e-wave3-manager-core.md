# E2E Wave 3 — Manager Dashboard Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the Playwright suite to cover the authenticated manager core (login → home, auth guard, manual booking, booking action, settings save, bookings list+filter).

**Architecture:** Reuses the Wave 1/2 foundation. New: an authenticated host fixture (Supabase admin `createUser` + `demo_access_codes` + an owned property), a Playwright `setup` project that logs in via the real `/api/auth/demo-login` and saves `storageState`, and a `manager` project that reuses that session.

**Tech Stack:** Playwright (projects + dependencies + storageState), Supabase local (admin API for the auth user), Next.js, the existing `e2e/` harness.

**Spec:** `docs/superpowers/specs/2026-06-09-e2e-wave3-manager-core-design.md`

**Execution context:** ⚠️ Other sessions may be active. Execute in an isolated git worktree (`superpowers:using-git-worktrees`), branch `feat/e2e-wave3`, off current `origin/main` (Waves 1+2 merged). Ship via PR to main. Local Supabase + Colima must run; reuse the running stack (the DB container is `supabase_db_e2e-foundation` from earlier — same schema). Create `.env.e2e.local` from `supabase status -o env` keys (see Wave 1/2 README) plus `E2E_OTP_BYPASS=true`, `E2E_EXTRACT_BYPASS=true`, `STRIPE_WEBHOOK_SECRET=whsec_e2e_local`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`, `GUIDE_TOKEN_SECRET=e2e-guide-secret`.

**Verified facts:**
- `/api/auth/demo-login` (`src/app/api/auth/demo-login/route.ts`): `localhost`-guarded; POST `{email, code}` (code is `^\d{6}$`); looks up `demo_access_codes(email, code) → auth_user_id`; mints a magiclink OTP via admin `generate_link` and `verifyOtp`s it → sets `sb-*` cookies; returns `{ok:true}`. Rate-limited 5/15min/IP (the E2E rate-limit bypass on main does NOT cover this route — if a run exhausts it, wire `isE2ERateLimitBypass()` in like the guest-doc routes; note for the implementer).
- `demo_access_codes` (migration 068): columns `id`, `email`, `code`, `auth_user_id uuid NOT NULL REFERENCES auth.users(id)`, `UNIQUE(email, code)`. RLS forces deny (service-role bypasses).
- `auth.users` (local): only `id`, `is_sso_user`, `is_anonymous` are NOT NULL (latter two defaulted). The magiclink flow needs a confirmed user → create via **admin API** `supabase.auth.admin.createUser({ email, email_confirm: true })`, NOT a raw INSERT.
- Manager routes gate on ownership: `/api/bookings/manual` uses `requireAuth()` + `getOwnedPropertyIds()`. So the seeded property's `owner_user_id` MUST equal the host's auth id.
- `manualBookingSchema` (`src/lib/validations.ts`): `room_id` uuid, `check_in`/`check_out` `YYYY-MM-DD`, `guest_name`, `guest_email`, `guest_phone?`, `channel` enum default "direct", `total` positive, `notes?`, `adults` (≥1, default 2), `children` (≥0, default 0), `extras?`. POST `/api/bookings/manual`.
- Wave 1/2 harness: `e2e/helpers/db.ts` (`dbQuery`), `e2e/global-setup.ts` (clears `e0000000-%` room bookings before each run), `playwright.config.ts` (projects desktop+mobile, fake-media flags, CI webServer hits `/book/<seeded>`), seed `e2e/fixtures/seed.sql`.
- Server reads session from `sb-*` cookies via `createServerClient` (`src/lib/supabase/server.ts`); middleware redirects unauthenticated `/manager/*` → `/login` (`src/lib/supabase/middleware.ts`).

---

### Task 0: Worktree + infra

- [ ] **Step 1:** Worktree via `superpowers:using-git-worktrees`: branch `feat/e2e-wave3` off `origin/main`. `pnpm install`.
- [ ] **Step 2:** `colima status || colima start`; reuse the running supabase stack (or `supabase start`). Write `.env.e2e.local` (see context). `pnpm vitest run 2>&1 | tail -2` → baseline green. Boot sanity: build + start, `curl /api/health`.

### Task 1: Authenticated host fixture (seed + global-setup)

**Files:**
- Modify: `e2e/fixtures/seed.sql`
- Modify: `e2e/global-setup.ts`

The auth user must be created via the admin API (not SQL), so it goes in `global-setup`; the property + demo code + bookings go in `seed.sql` keyed to the host's fixed UUID.

- [ ] **Step 1:** Decide the host UUID: `e0000000-0000-4000-8000-00000000d001`. In `global-setup.ts`, before/after the existing booking-clear, idempotently create the auth user with that exact id via the admin API. Read the current global-setup (it uses `dbQuery` against pg). Add a Supabase admin client call:

```ts
import { createClient } from "@supabase/supabase-js";

const HOST_ID = "e0000000-0000-4000-8000-00000000d001";
const HOST_EMAIL = "e2e-host@test.bedly.io";

async function ensureHostUser() {
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  // Idempotent: create with a fixed id; ignore "already registered".
  const { error } = await admin.auth.admin.createUser({
    // @ts-expect-error — admin API accepts an explicit id (GoTrue) though the
    // SDK type omits it; required so the seed SQL can reference a fixed owner.
    id: HOST_ID,
    email: HOST_EMAIL,
    email_confirm: true,
  });
  if (error && !/already.*registered|already.*exists|duplicate/i.test(error.message)) {
    throw error;
  }
}
```

Verify the admin SDK accepts an explicit `id` against local GoTrue — if it does NOT honor the id (creates a random one), fall back to: createUser by email, then read its id back (`admin.auth.admin.listUsers` filtered, or a `dbQuery` on `auth.users` by email) and use THAT id to upsert the demo code + property owner. Pick whichever the local GoTrue actually supports; the rest of the fixture must reference the real host id. If the dynamic-id path is needed, do the demo-code + property `owner_user_id` writes in global-setup (after the id is known) rather than static seed.sql.
- [ ] **Step 2:** Call `ensureHostUser()` from the default export, awaited before returning.
- [ ] **Step 3:** In `seed.sql` (if the host id is static/honored) add idempotent rows:

```sql
-- Wave 3: demo-login code for the host (auth user created in global-setup).
insert into demo_access_codes (email, code, auth_user_id)
values ('e2e-host@test.bedly.io', '123456', 'e0000000-0000-4000-8000-00000000d001')
on conflict (email, code) do nothing;

-- Host-owned property (manager routes gate on owner_user_id).
insert into properties (id, name, address, description, currency, stripe_charges_enabled, owner_user_id, settings)
values ('e0000000-0000-4000-8000-0000000000a3',
        'E2E Manager Hotel', 'Via Manager 1, Testville', 'E2E owned fixture', 'EUR', true,
        'e0000000-0000-4000-8000-00000000d001',
        jsonb_build_object('checkInTime','15:00','checkOutTime','11:00','houseRules','Existing rules'))
on conflict (id) do nothing;

insert into rooms (id, property_id, name, type, price, max_guests, active)
values ('e0000000-0000-4000-8000-0000000000b4',
        'e0000000-0000-4000-8000-0000000000a3',
        'E2E Manager Room', 'double', 120, 4, true)
on conflict (id) do nothing;
```

(If the host id is dynamic, write these via `dbQuery` in global-setup after the id is resolved — same values, parameterized.) Adapt column names to the real schema (`\d properties`, `\d rooms` — confirm `owner_user_id`, `active`).
- [ ] **Step 4:** Apply + verify: `docker exec supabase_db_e2e-foundation psql -U postgres -d postgres -c "select id from auth.users where email='e2e-host@test.bedly.io'"` (after running global-setup once — or trigger it via `pnpm e2e --grep nothing` which runs global-setup, or a tiny node script). Confirm the demo code + property rows exist and `properties.owner_user_id` matches the host id.
- [ ] **Step 5: Commit**

```bash
git add e2e/fixtures/seed.sql e2e/global-setup.ts
git commit -m "feat(e2e): authenticated host fixture — admin-created user + owned property + demo code"
```

### Task 2: Playwright setup project (demo-login → storageState)

**Files:**
- Create: `e2e/manager.setup.ts`
- Modify: `playwright.config.ts`, `.gitignore`

- [ ] **Step 1:** `e2e/manager.setup.ts` — a setup spec that logs in and saves storageState:

```ts
import { test as setup, expect } from "@playwright/test";

const AUTH_FILE = "e2e/.auth/manager.json";

setup("authenticate as host via demo-login", async ({ page, request, baseURL }) => {
  // The app's real session path: demo-login mints + verifies a magiclink OTP
  // server-side and sets sb-* cookies on the response. Use the page's request
  // context so the cookies land in the context we then save.
  const res = await page.request.post(`${baseURL}/api/auth/demo-login`, {
    data: { email: "e2e-host@test.bedly.io", code: "123456" },
  });
  expect(res.ok(), `demo-login failed: ${res.status()} ${await res.text()}`).toBeTruthy();

  // Sanity: the session works — /manager/home loads (not redirected to /login).
  await page.goto("/manager/home");
  await expect(page).toHaveURL(/\/manager\/home/, { timeout: 15_000 });

  await page.context().storageState({ path: AUTH_FILE });
});
```

If `page.request.post` cookies don't propagate to `page.context()` reliably, switch to driving a real form-less login: `await page.goto("/login")` is the OTP UI (not usable headless without email). The demo-login POST via `page.request` is the intended path — the response Set-Cookie lands in the page's context. Verify by the `/manager/home` assertion. If cookies still don't stick, use `apiRequest` + manually `context.addCookies` from the response headers (read the Set-Cookie). Prefer the simplest that makes `/manager/home` load.
- [ ] **Step 2:** `playwright.config.ts` — add a `setup` project and a `manager` project depending on it. Keep the existing `desktop`/`mobile` projects (guest specs). Add:

```ts
  projects: [
    { name: "setup", testMatch: /manager\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } }, testIgnore: /manager\.(setup|spec)\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 5"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } }, testIgnore: /manager\.(setup|spec)\.ts/ },
    { name: "manager", testMatch: /manager\.spec\.ts/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/manager.json" } },
  ],
```

(Read the current projects block first; merge — don't drop the fake-media flags on desktop/mobile. The `testIgnore` on desktop/mobile prevents them from also running the manager specs.)
- [ ] **Step 3:** `.gitignore`: add `e2e/.auth/`.
- [ ] **Step 4:** Verify: boot the app (prod build, env sourced), `pnpm exec playwright test --project=setup` → the setup test passes and `e2e/.auth/manager.json` is written with sb-* cookies (`cat e2e/.auth/manager.json | grep -o sb- | head`).
- [ ] **Step 5: Commit**

```bash
git add e2e/manager.setup.ts playwright.config.ts .gitignore
git commit -m "feat(e2e): manager auth setup project — demo-login → storageState"
```

### Task 3: Manager helpers + login/guard specs (scenarios 1, 2)

**Files:**
- Create: `e2e/helpers/manager.ts`, `e2e/manager.spec.ts`

- [ ] **Step 1:** `e2e/helpers/manager.ts` — fixture ids + booking seeders:

```ts
import { dbQuery } from "./db";

export const HOST_ID = "e0000000-0000-4000-8000-00000000d001";
export const MGR_PROPERTY = "e0000000-0000-4000-8000-0000000000a3";
export const MGR_ROOM = "e0000000-0000-4000-8000-0000000000b4";
export const MGR_GUEST = "e0000000-0000-4000-8000-0000000000c1"; // reuse the verified guest

/** Seeds a booking on the owned manager property in a given status; far-future
 *  dates to avoid the room+dates exclusion constraint. Returns { id, ref }. */
export async function seedManagerBooking(
  opts: { status?: string; checkInDays?: number } = {},
): Promise<{ id: string; ref: string }> {
  const status = opts.status ?? "pending";
  const days = opts.checkInDays ?? 400 + Math.floor(Math.random() * 200) * 2;
  const rows = await dbQuery<{ id: string; booking_ref: string }>(
    `insert into bookings (booking_ref, room_id, guest_id, check_in, check_out, status, total, paid, adults, children)
     values ('CS-' || upper(encode(extensions.gen_random_bytes(4),'hex')),
             $1, $2, CURRENT_DATE + ${days}, CURRENT_DATE + ${days} + 1, $3, 120, 0, 2, 0)
     returning id, booking_ref`,
    [MGR_ROOM, MGR_GUEST, status],
  );
  return { id: rows[0].id, ref: rows[0].booking_ref };
}
```

(global-setup clears `e0000000-%` room bookings — MGR_ROOM is covered, so these clear between runs. Confirm the global-setup delete matches rooms under any `e0000000-%` property, not just E2E Hotel — read it; if it only targets specific rooms, broaden to all `e0000000-%`-property rooms.)
- [ ] **Step 2:** `e2e/manager.spec.ts` — scenarios 1 + 2:

```ts
import { test, expect } from "@playwright/test";

test.describe("manager core", () => {
  test("login → home shows the owned property", async ({ page }) => {
    await page.goto("/manager/home");
    await expect(page).toHaveURL(/\/manager\/home/);
    // The owned property name appears (proves session + ownership scope).
    await expect(page.getByText("E2E Manager Hotel")).toBeVisible({ timeout: 15_000 });
  });

  test("unauthenticated → redirected to /login", async ({ browser }) => {
    // Fresh context with NO storageState.
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const p = await ctx.newPage();
    await p.goto("/manager/bookings");
    await expect(p).toHaveURL(/\/login/, { timeout: 15_000 });
    await ctx.close();
  });
});
```

Validate the home selector against the real page — the property name may render in a switcher/header; read `src/app/manager/home/page.tsx` + the sidebar/PropertySwitcher for the actual element. Keep selectors in the spec only if trivial; factor repeated nav into `manager.ts` if it grows.
- [ ] **Step 3:** Boot prod build; `pnpm e2e --project=manager` → 2 pass (the setup dependency runs first). Iterate selectors.
- [ ] **Step 4: Commit**

```bash
git add e2e/helpers/manager.ts e2e/manager.spec.ts
git commit -m "feat(e2e): manager login → home + auth guard (2 scenarios)"
```

### Task 4: Manual booking + booking action (scenarios 3, 4)

**Files:**
- Modify: `e2e/manager.spec.ts` (+ `e2e/helpers/manager.ts` if nav helpers help)

- [ ] **Step 1:** Read `src/app/manager/bookings/new/page.tsx` (the manual-booking form: room select, date inputs, guest fields, total, adults/children, submit) and `src/app/manager/bookings/[id]/page.tsx` + the action buttons (Confirm/Check-in — likely calling `/api/actions/manager` or a status PATCH; find the exact control + endpoint). Drive HEADED (`pnpm e2e --project=manager --headed`) to discover selectors.
- [ ] **Step 2:** Add scenario 3 (manual booking):

```ts
  test("manual booking creation persists + appears in the list", async ({ page }) => {
    await page.goto("/manager/bookings/new");
    // …fill the form: pick "E2E Manager Room", future dates, guest name/email,
    //   total, adults=2; submit. (Drivers discovered from the form component.)
    // Assert success (redirect to the booking detail or the list).
    // DB assert: a booking exists on MGR_ROOM with the entered guest + adults.
    const rows = await import("./helpers/db").then(m =>
      m.dbQuery(`select b.adults, g.email from bookings b join guests g on g.id=b.guest_id
                 where b.room_id=$1 and g.email=$2 order by b.created_at desc limit 1`,
                ["e0000000-0000-4000-8000-0000000000b4", /* the email you typed */]));
    expect(rows[0]).toMatchObject({ adults: 2 });
  });
```

Use a unique guest email per run (`e2e-mgr-${Date.now()}@test.bedly.io`) to avoid dedup/ambiguity. Fill the real form fields; assert the persisted row + that it shows in `/manager/bookings`.
- [ ] **Step 3:** Add scenario 4 (booking action). Seed a pending booking, open its detail, click Confirm (or Check-in), assert the status transition in the DB:

```ts
  test("confirm a pending booking transitions its status", async ({ page }) => {
    const { id, ref } = await import("./helpers/manager").then(m => m.seedManagerBooking({ status: "pending" }));
    await page.goto(`/manager/bookings/${id}`);
    // …click the Confirm action (real control); confirm any dialog.
    await expect(page.getByText(/confirmed|checked.?in/i)).toBeVisible({ timeout: 15_000 });
    const rows = await import("./helpers/db").then(m =>
      m.dbQuery(`select status from bookings where id=$1`, [id]));
    expect(["confirmed", "checked-in"]).toContain(rows[0].status);
  });
```

Pick whichever action the detail page exposes for a pending booking (Confirm or Check-in) and assert that specific resulting status.
- [ ] **Step 4:** `pnpm e2e --project=manager` → 4 pass. Commit:

```bash
git add e2e/manager.spec.ts e2e/helpers/manager.ts
git commit -m "feat(e2e): manager manual booking + booking-action (2 scenarios)"
```

### Task 5: Settings save + bookings list/filter (scenarios 5, 6)

**Files:**
- Modify: `e2e/manager.spec.ts`

- [ ] **Step 1:** Read the property settings page (`src/app/manager/settings/property/page.tsx`) — find an easily-asserted editable field (house rules textarea or WiFi name) + the Save control + the PUT/PATCH endpoint. Read the bookings list (`src/app/manager/bookings/page.tsx`) — the status filter control (Select/Tabs from the ListPageToolbar).
- [ ] **Step 2:** Scenario 5 (settings save):

```ts
  test("property settings save persists and survives reload", async ({ page }) => {
    const marker = `E2E rules ${Date.now()}`;
    await page.goto("/manager/settings/property"); // adjust to the real settings route
    // …edit the house-rules field to `marker`; click Save; wait for success toast/confirmation.
    await page.reload();
    // …assert the field still shows `marker`.
    const rows = await import("./helpers/db").then(m =>
      m.dbQuery(`select settings->>'houseRules' as hr from properties where id=$1`,
                ["e0000000-0000-4000-8000-0000000000a3"]));
    expect(rows[0].hr).toContain("E2E rules");
  });
```

If the property settings page requires selecting the property first (multi-property), navigate via the switcher to "E2E Manager Hotel". The host owns only that property, so it should default. Assert BOTH the reload-persistence (UI) AND the DB value.
- [ ] **Step 3:** Scenario 6 (bookings list + filter). Seed 2 bookings in different statuses (e.g. pending + confirmed) via `seedManagerBooking`; load `/manager/bookings`; assert both refs appear; apply a status filter (e.g. "Confirmed") and assert the pending one is hidden / the confirmed one remains:

```ts
  test("bookings list shows seeded bookings and the status filter narrows them", async ({ page }) => {
    const a = await import("./helpers/manager").then(m => m.seedManagerBooking({ status: "pending" }));
    const b = await import("./helpers/manager").then(m => m.seedManagerBooking({ status: "confirmed" }));
    await page.goto("/manager/bookings");
    await expect(page.getByText(a.ref)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(b.ref)).toBeVisible();
    // …apply the "Confirmed" status filter (real control)…
    await expect(page.getByText(b.ref)).toBeVisible();
    await expect(page.getByText(a.ref)).toHaveCount(0);
  });
```

Adapt the filter interaction to the real ListPageToolbar control + the exact status labels.
- [ ] **Step 4:** `pnpm e2e --project=manager` → 6 pass. Run the FULL `pnpm e2e` (guest waves + manager) to confirm no cross-project interference (the setup project runs once; manager is desktop-only). Commit:

```bash
git add e2e/manager.spec.ts
git commit -m "feat(e2e): manager settings save + bookings list/filter (2 scenarios)"
```

### Task 6: CI wiring + docs + ship

**Files:**
- Modify: `.github/workflows/e2e.yml` (only if needed), `e2e/README.md`, `e2e/.env.e2e.example`

- [ ] **Step 1:** CI: the manager specs need no NEW env (supabase keys + service-role already present; demo-login is localhost-guarded and the CI host is localhost). Confirm `e2e.yml` runs ALL projects (it runs `pnpm e2e` = all projects incl. setup+manager). The setup project writes `e2e/.auth/manager.json` at runtime (gitignored) — ensure the CI working dir allows it (it does). If the global-setup admin `createUser` needs the app NOT running (it talks to supabase auth directly), confirm it runs fine in CI's order (supabase up → seed → build → playwright[global-setup→setup→specs]). No `e2e.yml` change expected; verify by reading it.
- [ ] **Step 2:** Full local verification on a fresh prod build: `lsof -ti:3000 | xargs kill -9; pnpm build; (boot); pnpm e2e` → all waves green (Wave1 28/2 + Wave2 6×2 mobile-gated + Wave3 6 manager). Run TWICE for re-runnability. `pnpm vitest run`, `npx tsc --noEmit`, `pnpm lint` (0 errors).
- [ ] **Step 3:** `e2e/README.md`: add a Wave 3 section — the demo-login + storageState auth model, the `setup`/`manager` projects, the 6 scenarios, the owned-host fixture (admin-created user + demo code + owned property). `e2e/.env.e2e.example`: no new vars, but note the manager specs depend on the supabase service-role key (already listed).
- [ ] **Step 4: Commit + push + PR**

```bash
git add e2e/README.md e2e/.env.e2e.example .github/workflows/e2e.yml
git commit -m "docs(e2e): Wave 3 README + CI notes"
git push -u origin feat/e2e-wave3
```

Merge latest `origin/main` into the branch (resolve conflicts in `playwright.config.ts` / `e2e.yml` / README / seed.sql — likely the projects block + seed additions), re-run `pnpm e2e` to confirm composition, open the PR to main. PR body: the 6 manager scenarios, the demo-login+storageState auth model, any production-code change discovered (called out for review), verification counts. Watch the `e2e` CI check to green before merge (first run validates the auth-setup + admin-createUser on the GitHub runner). Leave the merge to the user.

---

## Self-review notes

- **Spec coverage:** auth model = Tasks 1 (fixture) + 2 (setup→storageState); 6 scenarios = Tasks 3 (login/guard) + 4 (booking/action) + 5 (settings/list); fixtures = Task 1; CI/docs = Task 6. The `auth.users` fragility risk is resolved by the admin-`createUser` decision (Task 1), with a dynamic-id fallback spelled out.
- **Prod-code surface:** none planned; the demo-login rate-limit-bypass wiring is flagged as a conditional (only if a run exhausts it). Any real bug found gets the Wave 1/2 treatment (minimal fix + contract test + PR callout).
- **Selector hypotheses:** the manager form/action/filter selectors are explicitly validate-against-component (read the page, drive headed) — investigation guidance, centralized where repeated, not placeholders.
- **Date isolation:** manager bookings seeded at `CURRENT_DATE + 400..800` (beyond guest waves' windows) → no exclusion-constraint collisions; global-setup clears `e0000000-%` bookings (verify it covers the new MGR_ROOM/property — broadened in Task 3 if needed).
- **storageState freshness:** regenerated each run by the `setup` dependency project; `e2e/.auth/` gitignored — no committed session.
