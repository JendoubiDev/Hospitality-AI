# Playwright E2E Foundation + Wave 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-PR Playwright E2E suite (guest booking widget + cancellation) running against a local-Docker Supabase in CI, plus a read-only post-deploy smoke pack on staging.

**Architecture:** Two layers per spec `docs/superpowers/specs/2026-06-06-playwright-e2e-foundation-design.md`. Layer A: GitHub Actions boots `supabase start` (Docker), applies all migrations from zero, seeds deterministic fixtures, runs `next build && next start` with test env (Twilio unset → OTP dev-mode `000000`; Resend unset → links read from DB; Stripe TEST keys → real test-mode API for checkout-session creation, webhook simulated with a generated test signature). Layer B: tiny workflow hitting 4 read-only staging endpoints after deploy.

**Tech Stack:** Playwright (`@playwright/test`), Supabase CLI, Next.js 14 standalone server, Stripe Node SDK (signature generation), GitHub Actions.

**Execution context:** ⚠️ ANOTHER Claude session is active on this checkout (city-tax engine). Execute this plan in an isolated git worktree (`superpowers:using-git-worktrees`), branch `feat/e2e-foundation`, and ship via PR to main — do NOT commit directly on main from the shared checkout.

**Verified facts (don't re-derive):**
- No `supabase/config.toml` exists — Supabase CLI never initialized in this repo. Migrations live in `supabase/migrations/001…099+`.
- `src/app/api/stripe/checkout/route.ts:327` creates the Checkout Session WITHOUT `stripeAccount` when the property has no connected account with `charges_enabled` — so a seeded property with `properties.stripe_charges_enabled=true` and no `stripe_connect_accounts` row yields a platform-account session. CI only needs a platform TEST secret key.
- Stripe webhook route: `src/app/api/stripe/webhook/route.ts`, verifies via `getStripe().webhooks.constructEvent` + `STRIPE_WEBHOOK_SECRET`; existing test `src/app/api/stripe/webhook/__tests__/route.test.ts` documents the event payload shapes (copy the `checkout.session.completed` shape from there).
- Webhook idempotency: `stripe_webhook_logs` keyed by event id — simulated events need unique `evt_e2e_{runId}` ids.
- OTP dev mode: with `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN`/`TWILIO_VERIFY_SERVICE_SID` unset and `NODE_ENV !== 'production'`… NOTE: `next start` sets `NODE_ENV=production`, and `/api/verify/phone/send` (route.ts:30) returns 503 in production when Twilio is missing! → the E2E env MUST set a Twilio bypass. Resolution in Task 3.
- Widget UI copy in EN (Playwright default locale): "Continue", "Skip — No extras", "Review Booking", "Reserve & pay on arrival", "Send code", "Verify", terms checkbox `#accept-terms`, OTP input `aria-label="6-digit verification code"`.
- Booking dedup: 60s rate-limit on room+dates+email — every test books with a unique email and/or unique dates.
- Rate limits use Upstash when configured; without `UPSTASH_*` env they fall back to in-memory (verify in `src/lib/rate-limit.ts` — if Upstash is REQUIRED, leave the vars unset and confirm fallback exists; if not, add one).

---

### Task 0: Worktree + branch

- [ ] **Step 1:** Create the isolated worktree (use the `superpowers:using-git-worktrees` skill): branch `feat/e2e-foundation` off current `origin/main`. All subsequent tasks run inside the worktree directory.
- [ ] **Step 2:** `pnpm install` in the worktree. Run `pnpm vitest run 2>&1 | tail -2` → expect all tests pass (baseline green).

### Task 1: Supabase CLI init + migrations-from-zero

**Files:**
- Create: `supabase/config.toml` (via CLI)
- Possibly modify: broken migration files (only the minimal fix to make the chain apply from scratch)

- [ ] **Step 1:** Check CLI availability: `supabase --version` (install via `brew install supabase/tap/supabase` if missing). Docker must be running.
- [ ] **Step 2:** `supabase init` (creates `supabase/config.toml`; do NOT overwrite the existing `supabase/migrations`). In `config.toml`, set `[db] major_version = 17` only if the remote projects use PG17 — check with `supabase projects list` or leave default.
- [ ] **Step 3:** `supabase start` — first boot pulls Docker images (minutes). Then `supabase db reset` which replays ALL migrations from 001.
- [ ] **Step 4:** Expect failures — the chain has never run from zero. For each failure: read the offending migration, apply the **minimal** fix (e.g. missing `if not exists`, reference to an extension/schema not enabled locally, `auth.users` assumptions). Document every fix in the commit message. Iterate until `supabase db reset` completes clean.
- [ ] **Step 5:** Sanity: `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -c "\dt public.*" | head -30` → the full table set (properties, rooms, bookings, guests, …) exists.
- [ ] **Step 6:** Commit: `git add supabase/config.toml supabase/migrations && git commit -m "chore(e2e): supabase local config; migration chain applies from zero"`

### Task 2: Deterministic seed

**Files:**
- Create: `e2e/fixtures/seed.sql`

- [ ] **Step 1:** Read the real schema constraints first: `psql … -c "\d properties" -c "\d rooms" -c "\d guests"` — note NOT NULL columns (e.g. `guests.name`, `properties.currency`) and whether `properties.owner_user_id` (or equivalent) is nullable. If an auth user is required, insert one into `auth.users` (local Supabase allows direct insert; fixed UUID `00000000-0000-0000-0000-00000000e2e1` — adjust to valid hex: use `e0000000-0000-0000-0000-000000000001`).
- [ ] **Step 2:** Write `e2e/fixtures/seed.sql` — idempotent (`on conflict (id) do nothing`), fixed UUIDs:

```sql
-- E2E fixtures. Idempotent: fixed UUIDs + ON CONFLICT DO NOTHING.
-- Property 1: "E2E Hotel" — unpaid options ON, the regression museum.
insert into properties (id, name, address, description, currency, stripe_charges_enabled, settings)
values (
  'e0000000-0000-0000-0000-0000000000a1',
  'E2E Hotel', 'Via Test 1, Testville', 'E2E fixture property', 'EUR', true,
  jsonb_build_object(
    'allow_pay_at_property', true,
    'bank_transfer', jsonb_build_object('enabled', true, 'iban', 'IT60X0542811101000000123456', 'account_holder', 'E2E Host', 'deadline_days', 3),
    'checkInTime', '15:00', 'checkOutTime', '11:00',
    'houseRules', 'No parties. No smoking.',
    'cancellation_policy', jsonb_build_object(
      'type', 'custom', 'preset', 'custom',
      'tiers', jsonb_build_array(
        jsonb_build_object('days_before_checkin', 2, 'refund_percent', 100),
        jsonb_build_object('days_before_checkin', 0, 'refund_percent', 0)
      )
    )
  )
)
on conflict (id) do nothing;

-- Single room max 1 guest (party-size regression fixture)
insert into rooms (id, property_id, name, type, price, max_guests, active)
values ('e0000000-0000-0000-0000-0000000000b1',
        'e0000000-0000-0000-0000-0000000000a1',
        'E2E Single', 'Single', 80, 1, true)
on conflict (id) do nothing;

-- Double room with extra-adult surcharge (pricing fixture)
insert into rooms (id, property_id, name, type, price, max_guests, base_guests, extra_adult_fee, active)
values ('e0000000-0000-0000-0000-0000000000b2',
        'e0000000-0000-0000-0000-0000000000a1',
        'E2E Double', 'Double', 100, 4, 2, 20, true)
on conflict (id) do nothing;

-- Property 2: Stripe-only (no unpaid options)
insert into properties (id, name, address, description, currency, stripe_charges_enabled, settings)
values ('e0000000-0000-0000-0000-0000000000a2',
        'E2E Stripe Only', 'Via Test 2, Testville', 'E2E fixture property', 'EUR', true, '{}'::jsonb)
on conflict (id) do nothing;

insert into rooms (id, property_id, name, type, price, max_guests, active)
values ('e0000000-0000-0000-0000-0000000000b3',
        'e0000000-0000-0000-0000-0000000000a2',
        'E2E Room', 'Double', 120, 2, true)
on conflict (id) do nothing;

-- Returning guest, already phone-verified (OTP short-circuit path)
insert into guests (id, name, email, phone, phone_verified, phone_verified_at, visits_count)
values ('e0000000-0000-0000-0000-0000000000c1',
        'E2E Verified', 'e2e-verified@test.bedly.io', '+39 333 0000001', true, now(), 1)
on conflict (id) do nothing;
```

Adapt column names to the real schema from Step 1 (e.g. if `rooms.active` is `is_active`, if properties require `owner_user_id`, add the auth user + column). Keep UUID prefix `e0000000` for easy cleanup.
- [ ] **Step 3:** Apply: `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f e2e/fixtures/seed.sql` → no errors. Re-run → still no errors (idempotency).
- [ ] **Step 4:** Verify through the app: copy local keys from `supabase status -o env`; create `.env.e2e.local` (gitignored) with the minimal boot env (see Task 3 list); `pnpm dev` and `curl "http://localhost:3000/api/property/public?propertyId=e0000000-0000-0000-0000-0000000000a1"` → JSON with `allow_pay_at_property: true`.
- [ ] **Step 5:** Commit: `git add e2e/fixtures/seed.sql && git commit -m "feat(e2e): deterministic seed fixtures"`

### Task 3: Playwright scaffold + test-env contract

**Files:**
- Create: `playwright.config.ts`, `e2e/smoke.spec.ts`, `e2e/.env.e2e.example`
- Modify: `package.json` (scripts + devDependency), `vitest.config.ts` (exclude `e2e/`), `.gitignore` (`.env.e2e.local`, `playwright-report/`, `test-results/`)
- Possibly modify: `src/app/api/verify/phone/send/route.ts` + `check/route.ts` (E2E OTP bypass — see Step 2)

- [ ] **Step 1:** `pnpm add -D @playwright/test && pnpm exec playwright install chromium`. Scripts: `"e2e": "playwright test"`, `"e2e:ui": "playwright test --ui"`.
- [ ] **Step 2 — OTP dev-mode under `next start`:** the dev-mode branch in `/api/verify/phone/send|check` is gated on `process.env.NODE_ENV === "production"` → 503/reject. `next start` always runs with NODE_ENV=production, so CI would break. Fix: introduce an explicit opt-in env var instead of NODE_ENV inference. In BOTH routes replace the production check with:

```ts
const twilioConfigured = Boolean(twilio && serviceSid);
const e2eBypass = process.env.E2E_OTP_BYPASS === "true" && process.env.VERCEL_ENV !== "production";
if (!twilioConfigured) {
  if (!e2eBypass) {
    console.error("[verify/phone] Twilio env vars missing — phone verification disabled");
    return NextResponse.json({ error: "Phone verification unavailable" }, { status: 503 });
  }
  // E2E/dev bypass: accept the fixed code.
  // (send route: return NextResponse.json({ success: true, dev_mode: true });)
  // (check route: approved = code === "000000";)
}
```

Guard rails: the bypass var is never set on Vercel (and `VERCEL_ENV !== "production"` double-locks it). Update the local-dev experience: `.env.local` users add `E2E_OTP_BYPASS=true` (mention in `e2e/.env.e2e.example`). Run `pnpm vitest run src/lib/actions src/app/api` to confirm nothing depended on the old NODE_ENV branch; update unit tests if they did.
- [ ] **Step 3:** `playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["iPhone 14"] } }, // 390px — Bedly is mobile-first
  ],
  webServer: process.env.CI
    ? { command: "pnpm start", url: "http://localhost:3000/api/health", reuseExistingServer: false, timeout: 120_000 }
    : undefined,
});
```

- [ ] **Step 4:** `e2e/.env.e2e.example` documenting the full boot env (copy values from `supabase status -o env` + test keys): `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=…`, `SUPABASE_SERVICE_ROLE_KEY=…`, `STRIPE_SECRET_KEY=sk_test_…`, `STRIPE_WEBHOOK_SECRET=whsec_e2e_local`, `E2E_OTP_BYPASS=true`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`, `GUIDE_TOKEN_SECRET=e2e-guide-secret`, plus whatever `src/app/api/health/route.ts` and app boot actually require (derive by booting and fixing).
- [ ] **Step 5:** First spec `e2e/smoke.spec.ts`:

```ts
import { test, expect } from "@playwright/test";

const E2E_HOTEL = "e0000000-0000-0000-0000-0000000000a1";

test("booking widget renders for the seeded property", async ({ page }) => {
  await page.goto(`/book/${E2E_HOTEL}`);
  await expect(page.getByText(/check-in/i).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /continue/i })).toBeVisible({ timeout: 15_000 });
});
```

Run `pnpm e2e` against `pnpm dev` (both projects) → 2 passing. Adjust selectors to actual EN copy if needed (read `src/components/booking-widget/steps/DateStep.tsx` — the actual file name may differ; find via `ls src/components/booking-widget/steps/`).
- [ ] **Step 6:** Commit: `git add -A && git commit -m "feat(e2e): playwright scaffold, OTP bypass contract, smoke spec"`

### Task 4: Flow helpers

**Files:**
- Create: `e2e/helpers/booking-flow.ts`, `e2e/helpers/db.ts`

- [ ] **Step 1:** `e2e/helpers/db.ts` — direct Postgres reader (no Supabase client dependency; `pg` is available transitively or add as devDep):

```ts
import { Client } from "pg";

const CONN = process.env.E2E_DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export async function dbQuery<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: CONN });
  await client.connect();
  try {
    const res = await client.query(sql, params);
    return res.rows as T[];
  } finally {
    await client.end();
  }
}

export const bookingByRef = (ref: string) =>
  dbQuery("select * from bookings where booking_ref = $1", [ref]).then((r) => r[0]);

export const guestByEmail = (email: string) =>
  dbQuery("select * from guests where email = $1", [email]).then((r) => r[0]);
```

- [ ] **Step 2:** `e2e/helpers/booking-flow.ts` — read the step components first (`ls src/components/booking-widget/steps/` + the relevant files) and encode the flow ONCE:

```ts
import { Page, expect } from "@playwright/test";

export const E2E_HOTEL = "e0000000-0000-0000-0000-0000000000a1";
export const E2E_STRIPE_ONLY = "e0000000-0000-0000-0000-0000000000a2";

export function uniqueEmail(tag: string) {
  return `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@test.bedly.io`;
}

/** Picks check-in/check-out in the NEXT month (always-valid days), sets party size. */
export async function completeDatesStep(page: Page, opts: { checkInDay?: number; checkOutDay?: number; adults?: number } = {}) {
  const { checkInDay = 10, checkOutDay = 12, adults = 1 } = opts;
  await page.getByRole("button", { name: /next month|›/i }).click(); // adapt to the real aria-label/icon button
  await page.getByText(String(checkInDay), { exact: true }).first().click();
  await page.getByText(String(checkOutDay), { exact: true }).first().click();
  // party-size counter: minus/plus buttons next to "Adults"
  // default is 2 — click minus (adults default 2 → desired)
  for (let i = 2; i > adults; i--) await page.getByRole("button", { name: /decrease|−/i }).first().click();
  for (let i = 2; i < adults; i++) await page.getByRole("button", { name: /increase|\+/i }).first().click();
  await page.getByRole("button", { name: /continue/i }).click();
}

export async function selectRoom(page: Page, roomName: string) {
  await page.getByText(roomName, { exact: true }).first().click();
  await page.getByRole("button", { name: /continue|select/i }).click();
}

export async function skipExtras(page: Page) {
  await page.getByRole("button", { name: /skip|continue/i }).click();
}

export async function fillGuestInfo(page: Page, g: { name: string; email: string; phone?: string }) {
  await page.getByLabel(/full name/i).fill(g.name);
  await page.getByLabel(/email/i).fill(g.email);
  if (g.phone) await page.getByPlaceholder(/79 123 45 67/).fill(g.phone);
  await page.getByRole("button", { name: /review booking/i }).click();
}

export async function acceptTerms(page: Page) {
  await page.locator("#accept-terms").click();
}

export async function selectPayAtProperty(page: Page) {
  await page.getByText(/pay at property/i).click();
}

export async function completeOtp(page: Page) {
  await page.getByRole("button", { name: /send code/i }).click();
  await page.getByLabel("6-digit verification code").fill("000000");
  await page.getByRole("button", { name: /^verify$/i }).click();
}
```

EVERY selector above is a starting hypothesis — validate each against the component source and the rendered DOM (`pnpm e2e:ui` headed run), fix in place. This file is the only place selectors live.
- [ ] **Step 3:** No commit yet — helpers are proven by the first real spec (next task), commit there.

### Task 5: Unpaid-path specs (scenarios 2, 3, 4, 9, 10)

**Files:**
- Create: `e2e/booking-unpaid.spec.ts`

- [ ] **Step 1:** Write the five scenarios; each books unique dates/emails (dedup window):

```ts
import { test, expect } from "@playwright/test";
import { E2E_HOTEL, uniqueEmail, completeDatesStep, selectRoom, skipExtras, fillGuestInfo, acceptTerms, selectPayAtProperty, completeOtp } from "./helpers/booking-flow";
import { bookingByRef, guestByEmail } from "./helpers/db";

test.describe("unpaid bookings — pay at property / bank transfer", () => {
  test("returning verified guest skips OTP", async ({ page }) => {
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay: 10, checkOutDay: 11 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E Verified", email: "e2e-verified@test.bedly.io", phone: "333 0000001" });
    await selectPayAtProperty(page);
    await expect(page.getByText(/phone verified/i)).toBeVisible();   // short-circuit, no code entry
    await acceptTerms(page);
    await page.getByRole("button", { name: /reserve & pay on arrival/i }).click();
    await expect(page.getByText(/booking confirmed/i)).toBeVisible({ timeout: 20_000 });
    const ref = await page.locator("text=/[A-Z]{2}-[A-Z0-9]{8}/").first().innerText();
    const booking = await bookingByRef(ref.trim());
    expect(booking.status).toBe("pending");
    expect(booking.pending_payment_method).toBe("on_arrival");
  });

  test("new guest must verify phone via OTP (dev code)", async ({ page }) => {
    const email = uniqueEmail("otp");
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay: 12, checkOutDay: 13 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E New", email, phone: "333 7000001" });
    await selectPayAtProperty(page);
    const reserve = page.getByRole("button", { name: /reserve & pay on arrival/i });
    await acceptTerms(page);
    await expect(reserve).toBeDisabled();                      // gated until verified
    await completeOtp(page);
    await expect(page.getByText(/phone verified/i)).toBeVisible();
    await reserve.click();
    await expect(page.getByText(/booking confirmed/i)).toBeVisible({ timeout: 20_000 });
    const guest = await guestByEmail(email);
    expect(guest.phone_verified).toBe(true);
  });

  test("wrong OTP code shows an error and keeps confirm disabled", async ({ page }) => {
    const email = uniqueEmail("otp-wrong");
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay: 14, checkOutDay: 15 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E Wrong", email, phone: "333 7000002" });
    await selectPayAtProperty(page);
    await acceptTerms(page);
    await page.getByRole("button", { name: /send code/i }).click();
    await page.getByLabel("6-digit verification code").fill("111111");
    await page.getByRole("button", { name: /^verify$/i }).click();
    await expect(page.getByText(/invalid code/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /reserve & pay on arrival/i })).toBeDisabled();
  });

  test("bank transfer → instructions page with IBAN", async ({ page }) => {
    const email = uniqueEmail("bank");
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay: 16, checkOutDay: 17 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E Bank", email, phone: "333 7000003" });
    await page.getByText(/bank transfer/i).first().click();
    await acceptTerms(page);
    await completeOtp(page);
    await page.getByRole("button", { name: /reserve & get iban/i }).click();
    await page.waitForURL(/\/booking\/bank-transfer\//, { timeout: 20_000 });
    await expect(page.getByText(/IT60X0542811101000000123456/)).toBeVisible();
  });

  test("terms checkbox gates the confirm button; acceptance row is written", async ({ page }) => {
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay: 18, checkOutDay: 19 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E Verified", email: "e2e-verified@test.bedly.io", phone: "333 0000001" });
    await selectPayAtProperty(page);
    await expect(page.getByText(/phone verified/i)).toBeVisible();
    const reserve = page.getByRole("button", { name: /reserve & pay on arrival/i });
    await expect(reserve).toBeDisabled();                      // terms not ticked yet
    await acceptTerms(page);
    await reserve.click();
    await expect(page.getByText(/booking confirmed/i)).toBeVisible({ timeout: 20_000 });
    const ref = (await page.locator("text=/[A-Z]{2}-[A-Z0-9]{8}/").first().innerText()).trim();
    const booking = await bookingByRef(ref);
    const agreements = await import("./helpers/db").then(m =>
      m.dbQuery("select status, accepted_method from rental_agreements where booking_id = $1", [booking.id]));
    expect(agreements[0]).toMatchObject({ status: "accepted", accepted_method: "widget" });
  });
});
```

Booking-ref extraction: confirm the actual format (e.g. the confirmation screen shows the ref in a copyable pill — adapt the regex/locator to `ConfirmationStep`'s markup).
- [ ] **Step 2:** Run `pnpm e2e booking-unpaid` headed (`--headed --project=desktop`) until all 5 pass, fixing helper selectors as discovered. Then run both projects.
- [ ] **Step 3:** Commit: `git add e2e/ && git commit -m "feat(e2e): unpaid booking path — OTP, bank transfer, terms gate (5 scenarios)"`

### Task 6: Pay-now + simulated webhook (scenario 1)

**Files:**
- Create: `e2e/booking-paynow.spec.ts`, `e2e/helpers/stripe.ts`

- [ ] **Step 1:** Read `src/app/api/stripe/webhook/route.ts` and its existing unit test for the exact `checkout.session.completed` payload fields the handler consumes (booking ref/metadata, amount, payment_intent…).
- [ ] **Step 2:** `e2e/helpers/stripe.ts`:

```ts
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_dummy", { apiVersion: "2024-06-20" as Stripe.LatestApiVersion });

/** POSTs a signed checkout.session.completed event to the local webhook route. */
export async function simulateCheckoutCompleted(baseURL: string, opts: { bookingRef: string; amountTotal: number; sessionId?: string }) {
  const payload = JSON.stringify({
    id: `evt_e2e_${Date.now()}`,
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: opts.sessionId ?? `cs_test_e2e_${Date.now()}`,
        object: "checkout.session",
        payment_status: "paid",
        amount_total: opts.amountTotal,
        metadata: { bookingRef: opts.bookingRef },   // ← match the REAL metadata keys from the checkout route
        payment_intent: `pi_e2e_${Date.now()}`,
      },
    },
  });
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET || "whsec_e2e_local",
  });
  const res = await fetch(`${baseURL}/api/stripe/webhook`, {
    method: "POST",
    headers: { "stripe-signature": signature, "content-type": "application/json" },
    body: payload,
  });
  return res.status;
}
```

Align `metadata` keys and the webhook PATH (`/api/stripe/webhook` — verify the actual route folder) with what Step 1 found.
- [ ] **Step 3:** `e2e/booking-paynow.spec.ts`: complete the flow on "E2E Stripe Only" with a unique email, click the pay button, **wait for the navigation request to checkout.stripe.com but do not follow it** (`page.waitForURL(/checkout\.stripe\.com/)` is acceptable — session URL load is fine, no interaction); read the created booking ref from the DB (latest booking for that email), assert `total` equals the seeded room price × nights; call `simulateCheckoutCompleted` with the real ref + amount; poll `bookingByRef` until `status === "confirmed"` (timeout 10s). Requires a REAL `sk_test_` key locally/CI — if `STRIPE_SECRET_KEY` is missing, `test.skip()` with a clear message.
- [ ] **Step 4:** Run, fix, commit: `git commit -m "feat(e2e): pay-now checkout session + simulated webhook confirms booking"`

### Task 7: Regression specs (scenarios 5, 6, 7, 8)

**Files:**
- Create: `e2e/booking-regressions.spec.ts`

- [ ] **Step 1:** Four tests, mirrors of today's bugs:

```ts
// 5 — single room bookable with 1 adult; rejected with 2
test("single room (max 1): bookable with 1 adult", async ({ page }) => { /* flow with E2E Single, adults: 1 → confirmed; assert bookings.adults === 1 */ });
test("single room (max 1): party of 2 is rejected with a visible error", async ({ page }) => { /* adults: 2 → expect page.getByText(/too many guests/i) visible after reserve attempt; assert NO new booking row for that email */ });

// 6 — extra-adult pricing reaches the server
test("double with 3 adults: extra-adult fee in widget total and bookings.total", async ({ page }) => {
  /* E2E Double base 100, base_guests 2, extra_adult_fee 20, 1 night, 3 adults → widget review shows 120; after booking, bookings.total == 120 */
});

// 7 — restore never past rooms step
test("mid-flow reload restores to room selection with dates kept", async ({ page }) => {
  /* complete dates+room+extras+guest info; on review, page.reload(); expect "Choose your room" heading; dates preserved (header shows them); flow completable to confirmation */
});

// 8 — confirmation total honest (issue #316: currently FAILING — see Step 2)
test("confirmation screen shows the real booking total, not base price", async ({ page }) => {
  /* book E2E Double 3 adults pay-at-property → confirmation total text equals bookings.total; and copy must not say "paid" for unpaid methods */
});
```

Write them fully (reuse helpers; unique dates per test: days 20-27 of next month).
- [ ] **Step 2:** Scenario 8 tests #316 which is a KNOWN OPEN BUG — the test will legitimately fail. Two options: (a) fix #316 in this branch first (small: ConfirmationStep reads store total instead of recomputing; label switch for unpaid), then the test passes; (b) mark `test.fixme` referencing #316. **Do (a)** — read `src/components/booking-widget/steps/ConfirmationStep.tsx`, use the grand total already computed in the store/Review (`roomTotal + extras + lateCheckinFee` — or persist `bookings.total` readback), and switch the label for unpaid methods to "Total due at property" (i18n keys exist? add `widget.confirmation.totalDue` EN/IT/DE/FR following Task-2-of-OTP-plan conventions). Close #316 in the commit message.
- [ ] **Step 3:** Run all, fix, commit: `git commit -m "feat(e2e): regression specs for restore/party-size/pricing/confirmation; fix #316 confirmation total"`

### Task 8: Cancel specs (scenarios 11, 12)

**Files:**
- Create: `e2e/cancel.spec.ts`

- [ ] **Step 1:** Read `src/app/booking/cancel/page.tsx` (flow: load info by ref → email input → confirm) and `/api/booking/cancel`. Two tests:

```ts
test("cancel inside free window: 100% refund branch, booking cancelled", async ({ page }) => {
  // book E2E Double via pay-at-property (check-in day 10 next month → far from deadline)
  // goto /booking/cancel?ref={ref} (the email's link path — built from NEXT_PUBLIC_SITE_URL)
  // expect policy tiers visible + "Full refund" branch
  // fill the guest email, click cancel CTA, expect success state
  // dbQuery: bookings.status === "cancelled"
});

test("cancel past the free window: 0% refund shown, still cancellable", async ({ page }) => {
  // book with check-in = TOMORROW (inside D-2 → 0% tier): use real today+1 date in the CURRENT month picker
  // goto cancel page → expect "No refund" branch; cancel; status cancelled
});
```

Note for the second test: `completeDatesStep` only handles next-month days — extend it with an option `{ monthOffset: 0 | 1 }` and pick `today+1`/`today+2` days dynamically (compute from `new Date()`; skip month-navigation when offset 0; if today+2 spills into next month, navigate). Keep the logic IN THE HELPER.
- [ ] **Step 2:** Run, fix, commit: `git commit -m "feat(e2e): cancellation flow — refund tiers and cancelled state"`

### Task 9: CI workflow (Layer A)

**Files:**
- Create: `.github/workflows/e2e.yml`
- Read first: `.github/workflows/ci.yml` (mirror pnpm/node setup steps exactly)

- [ ] **Step 1:**

```yaml
name: E2E
on:
  pull_request:
  push:
    branches: [main]

jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - uses: supabase/setup-cli@v1
        with: { version: latest }
      - name: Start Supabase (applies all migrations)
        run: supabase start
      - name: Seed
        run: psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f e2e/fixtures/seed.sql
      - name: Build app
        run: pnpm build
        env: &appenv
          NEXT_PUBLIC_SUPABASE_URL: http://127.0.0.1:54321
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ env.SUPABASE_ANON_KEY }}   # exported by setup steps — see note
          SUPABASE_SERVICE_ROLE_KEY: ${{ env.SUPABASE_SERVICE_ROLE_KEY }}
          STRIPE_SECRET_KEY: ${{ secrets.STRIPE_TEST_SECRET_KEY }}
          STRIPE_WEBHOOK_SECRET: whsec_e2e_local
          E2E_OTP_BYPASS: "true"
          NEXT_PUBLIC_SITE_URL: http://localhost:3000
          GUIDE_TOKEN_SECRET: e2e-guide-secret
      - name: Install Playwright browsers
        run: pnpm exec playwright install --with-deps chromium
      - name: Run E2E
        run: pnpm e2e
        env: *appenv
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: playwright-report, path: playwright-report/ }
```

YAML anchors (`&appenv`) are NOT supported by GitHub Actions — inline the env block in both steps or hoist to job-level `env:`. Hoist to job-level. The local anon/service keys: `supabase start` prints them; capture with `supabase status -o env >> "$GITHUB_ENV"` step right after start (verify exact output names, e.g. `ANON_KEY`/`SERVICE_ROLE_KEY`, and map them). Add `STRIPE_TEST_SECRET_KEY` to repo secrets (coordinate with Giuseppe — test-mode key from the Stripe dashboard).
- [ ] **Step 2:** Push branch, open draft PR, iterate on the workflow until green. Time-check the job against the < 8 min budget (excluding first-run image pulls).
- [ ] **Step 3:** Commit any fixes; keep the PR open for final review (Task 11 merges).

### Task 10: Staging smoke pack (Layer B)

**Files:**
- Create: `src/app/api/debug/base-url/route.ts`, `.github/workflows/staging-smoke.yml`
- Test: `src/app/api/debug/__tests__/base-url.test.ts`

- [ ] **Step 1 (TDD):** unit test for the endpoint:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("GET /api/debug/base-url", () => {
  const OLD = { ...process.env };
  afterEach(() => { process.env = { ...OLD }; vi.resetModules(); });

  it("404s on production", async () => {
    process.env.VERCEL_ENV = "production";
    const { GET } = await import("../base-url/route");
    const res = await GET(new Request("http://x/api/debug/base-url", { headers: { "x-smoke-secret": "s" } }) as never);
    expect(res.status).toBe(404);
  });

  it("401s without the secret header", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.SMOKE_SECRET = "s3cret";
    const { GET } = await import("../base-url/route");
    const res = await GET(new Request("http://x/api/debug/base-url") as never);
    expect(res.status).toBe(401);
  });

  it("echoes NEXT_PUBLIC_SITE_URL with the secret on preview", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.SMOKE_SECRET = "s3cret";
    process.env.NEXT_PUBLIC_SITE_URL = "https://staging.bedly.io";
    const { GET } = await import("../base-url/route");
    const res = await GET(new Request("http://x/api/debug/base-url", { headers: { "x-smoke-secret": "s3cret" } }) as never);
    expect(await res.json()).toEqual({ base_url: "https://staging.bedly.io" });
  });
});
```

- [ ] **Step 2:** Implement:

```ts
import { NextRequest, NextResponse } from "next/server";

/** Read-only smoke probe: echoes the base URL email templates will use.
 *  Exists because staging once shipped emails with production links
 *  (NEXT_PUBLIC_SITE_URL missing on the Preview env, 2026-06-06).
 *  Hard-disabled in production; requires the smoke secret elsewhere. */
export async function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const secret = process.env.SMOKE_SECRET;
  if (!secret || request.headers.get("x-smoke-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ base_url: process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io" });
}
```

- [ ] **Step 3:** `.github/workflows/staging-smoke.yml` — triggered on `workflow_run` of the deploy… Vercel deploys aren't GitHub Actions; use `push` to main + a fixed wait-and-poll (staging deploys take ~3-5 min — poll `/api/health` until the `version` field equals `github.sha` short, max 10 min), then the 4 checks:

```yaml
name: Staging smoke
on:
  push:
    branches: [main]
jobs:
  smoke:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - name: Wait for staging deploy
        run: |
          SHORT_SHA="${GITHUB_SHA:0:7}"
          for i in $(seq 1 60); do
            V=$(curl -s --max-time 5 https://staging.bedly.io/api/health | grep -oE '"version":"[a-f0-9]+"' | cut -d'"' -f4 || true)
            [ "$V" = "$SHORT_SHA" ] && exit 0
            sleep 10
          done
          echo "staging never reached $SHORT_SHA (last: $V)"; exit 1
      - name: Health all-green
        run: |
          OUT=$(curl -s https://staging.bedly.io/api/health)
          echo "$OUT"
          echo "$OUT" | grep -q '"status":"healthy"'
      - name: Widget renders
        run: curl -sf "https://staging.bedly.io/book/${{ vars.SMOKE_PROPERTY_ID }}" | grep -qi "check-in"
      - name: Cancel-info responds for the permanent fixture booking
        run: curl -sf "https://staging.bedly.io/api/booking/cancel-info?ref=${{ vars.SMOKE_BOOKING_REF }}" | grep -q '"booking_ref"'
      - name: Email base URL points at staging
        run: |
          OUT=$(curl -sf -H "x-smoke-secret: ${{ secrets.SMOKE_SECRET }}" https://staging.bedly.io/api/debug/base-url)
          echo "$OUT" | grep -q '"base_url":"https://staging.bedly.io"'
      - name: Notify Slack on failure
        if: failure()
        run: |
          curl -s -X POST -H 'Content-Type: application/json' \
            -d '{"text":"🔴 Staging smoke FAILED for ${{ github.sha }} — ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"}' \
            "${{ secrets.SLACK_WEBHOOK_URL }}"
```

Setup coordination (needs Giuseppe / repo settings): repo **vars** `SMOKE_PROPERTY_ID` (a staging property, e.g. B&B Galati's id), `SMOKE_BOOKING_REF` (create one never-to-be-cancelled booking on staging and pin its ref), **secrets** `SMOKE_SECRET` (also set on Vercel Preview env), `SLACK_WEBHOOK_URL` (existing one). List these in the PR description as manual setup steps.
- [ ] **Step 4:** Run unit tests + commit: `git commit -m "feat(e2e): staging smoke pack + base-url probe (bug-4 class)"`

### Task 11: Docs + ship

- [ ] **Step 1:** Update `docs/architecture.html`: add the `/api/debug/base-url` endpoint node + a short note in the relevant section that E2E lives in `e2e/` (follow the file's inline-JSON node conventions; validate JSON after edit).
- [ ] **Step 2:** Add a short `e2e/README.md`: how to run locally (supabase start → seed → `pnpm e2e`), the env contract, the quarantine rule ("a test failing twice without a code cause gets `test.fixme` + tracking issue within 24h").
- [ ] **Step 3:** Full verification in the worktree: `pnpm vitest run` (all green), `pnpm e2e` (all green, both projects), `npx tsc --noEmit`, `pnpm lint`.
- [ ] **Step 4:** Push, finalize the PR (de-draft), include: what's covered (12 scenarios × 2 viewports), CI time measurement, manual setup checklist (Stripe test key secret, SMOKE_* vars/secrets, Vercel SMOKE_SECRET on Preview). Merge to main after the E2E workflow itself is green on the PR.

---

## Self-review notes

- **Spec coverage:** Layer A CI (Tasks 1-3, 9), seed museum (Task 2), 12 scenarios (Tasks 5-8 = 5+1+4+2), Stripe cut-at-redirect+webhook (Task 6), OTP dev-mode contract (Task 3 — spec said "designed for this" but NODE_ENV=production under `next start` breaks it; the explicit `E2E_OTP_BYPASS` env replaces the inference, double-locked against Vercel production), Layer B smoke + debug endpoint (Task 10), migration-chain-from-zero benefit (Task 1), quarantine rule (Task 11 README), worktree isolation (Task 0).
- **Known-failing-test policy:** scenario 8 (#316) is fixed in-branch (Task 7 Step 2) rather than shipped red.
- **Placeholders:** helper selectors are explicitly marked as hypotheses to validate against component source — that's an investigation instruction, not a TBD.
- **Type consistency:** `bookingByRef`/`guestByEmail`/`dbQuery` defined in Task 4, used in Tasks 5-8; `uniqueEmail` defined Task 4; `simulateCheckoutCompleted` defined and used in Task 6.
