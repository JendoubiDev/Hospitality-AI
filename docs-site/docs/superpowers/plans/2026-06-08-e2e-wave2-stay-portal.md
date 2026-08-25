# E2E Wave 2 — Stay Portal / Check-in Wizard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the Wave 1 Playwright suite to cover the guest stay portal + check-in wizard (manifest, document upload via deterministic OCR bypass, consent, compliance states).

**Architecture:** Reuses the Wave 1 foundation (local-Supabase-Docker CI, `e2e/helpers/db.ts`, `global-setup`, seed). Auth is the HMAC guide token (no login). One new production bypass (`E2E_EXTRACT_BYPASS`) makes the AI OCR deterministic in CI; Chromium fake-media flags drive the selfie step; Didit stays soft-fail (a tested scenario).

**Tech Stack:** Playwright, Supabase local, Next.js, the existing `e2e/` harness.

**Spec:** `docs/superpowers/specs/2026-06-08-e2e-wave2-stay-portal-design.md`

**Execution context:** ⚠️ Other sessions may be active on this checkout. Execute in an isolated git worktree (`superpowers:using-git-worktrees`), branch `feat/e2e-wave2`, off current `origin/main` (Wave 1 is merged — `e2e/` exists). Ship via PR to main. Local Supabase + Colima must be running; if not, `colima start` then `supabase start` inside the worktree (config.toml is committed from Wave 1).

**Verified facts:**
- `extractDocumentFields(frontBase64, backBase64)` in `src/lib/ai/extract-document-fields.ts` returns `DocumentExtractionResult { firstName, lastName, sex, birthDate, birthPlaceCountry, nationality, docType, docNumber, docIssuingCountry, confidence }` (all nullable except confidence `"high"|"medium"|"low"`). It already soft-fails to all-null on AI error. Insert the bypass at the top.
- `src/lib/guide-token.ts`: `generateGuideToken(bookingId)` (needs `GUIDE_TOKEN_SECRET`, already in `.env.e2e.local`), `validateGuideToken(bookingId, token)`. Token format `{timestamp}.{hmac}`, 14-day TTL.
- Wizard page `src/app/stay/[bookingId]/check-in/page.tsx`: `?token=` required, `?step=` is the source-of-truth state. `STEP_ORDER` (`types.ts`): `StepId = "upload"|"selfie"|"verify"|"share"|"others"|"consent"|"save"|"success"`. Step components in `_steps/`.
- Columns: `booking_guests.extracted_fields` (jsonb, migration 080), `.face_verified` / `.face_verified_by` / `.face_verified_at` (081), `bookings.precheckin_completed_at` (084), `booking_guests.doc_upload_token` (per-guest companion token).
- Existing E2E env (`e2e/.env.e2e.example` + `e2e.yml` job env): `E2E_OTP_BYPASS=true`, `STRIPE_SECRET_KEY=sk_test_dummy`, `GUIDE_TOKEN_SECRET=e2e-guide-secret`, supabase keys. `DIDIT_API_KEY` is unset (keep it unset).
- `playwright.config.ts`: two projects (desktop Chrome, mobile Pixel 5); CI webServer hits `/book/<seeded-id>` for readiness.

---

### Task 0: Worktree

- [ ] **Step 1:** Create worktree via `superpowers:using-git-worktrees`: branch `feat/e2e-wave2` off `origin/main`. `pnpm install`.
- [ ] **Step 2:** Ensure infra: `colima status || colima start`; in the worktree `supabase start` (reuses committed config); `pnpm vitest run 2>&1 | tail -2` → baseline green.

### Task 1: `E2E_EXTRACT_BYPASS` deterministic OCR + contract test

**Files:**
- Modify: `src/lib/ai/extract-document-fields.ts`
- Test: `src/lib/ai/__tests__/extract-bypass.test.ts` (create)

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/ai/__tests__/extract-bypass.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Bypass returns canned fields ONLY when E2E_EXTRACT_BYPASS=true AND not Vercel
// production — same double-lock as E2E_OTP_BYPASS. Otherwise the real AI path runs.
const generateTextMock = vi.fn();
vi.mock("../provider-manager", () => ({
  aiProviderManager: { generateText: (...a: unknown[]) => generateTextMock(...a) },
}));

const OLD = { ...process.env };
const FRONT = "data:image/jpeg;base64,AAAA";

beforeEach(() => {
  vi.resetModules();
  generateTextMock.mockReset();
  delete process.env.E2E_EXTRACT_BYPASS;
  delete process.env.VERCEL_ENV;
});
afterEach(() => { process.env = { ...OLD }; });

describe("extractDocumentFields — E2E_EXTRACT_BYPASS", () => {
  it("returns canned high-confidence fields without calling the AI when bypass set (non-prod)", async () => {
    process.env.E2E_EXTRACT_BYPASS = "true";
    const { extractDocumentFields } = await import("../extract-document-fields");
    const r = await extractDocumentFields(FRONT, null);
    expect(generateTextMock).not.toHaveBeenCalled();
    expect(r.confidence).toBe("high");
    expect(r.firstName).toBeTruthy();
    expect(r.lastName).toBeTruthy();
    expect(r.docNumber).toBeTruthy();
  });

  it("ignores the bypass on Vercel production (calls the AI path)", async () => {
    process.env.E2E_EXTRACT_BYPASS = "true";
    process.env.VERCEL_ENV = "production";
    generateTextMock.mockResolvedValue({ text: "{}" });
    const { extractDocumentFields } = await import("../extract-document-fields");
    await extractDocumentFields(FRONT, null);
    expect(generateTextMock).toHaveBeenCalled();
  });

  it("calls the AI path normally when the bypass is unset", async () => {
    generateTextMock.mockResolvedValue({ text: "{}" });
    const { extractDocumentFields } = await import("../extract-document-fields");
    await extractDocumentFields(FRONT, null);
    expect(generateTextMock).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2:** Run: `pnpm vitest run src/lib/ai/__tests__/extract-bypass.test.ts` → FAIL (no bypass yet; test 1 expects no AI call but the real path runs).

- [ ] **Step 3: Implement** — at the very top of the `extractDocumentFields` function body (before building `images`), add:

```ts
  // E2E deterministic OCR. Double-locked like E2E_OTP_BYPASS: active only when
  // E2E_EXTRACT_BYPASS=true AND not Vercel production — inert in prod. Lets the
  // check-in wizard E2E run without an AI key or nondeterministic output.
  if (process.env.E2E_EXTRACT_BYPASS === "true" && process.env.VERCEL_ENV !== "production") {
    return {
      firstName: "E2E",
      lastName: "DOCUMENT",
      sex: "M",
      birthDate: "1990-01-01",
      birthPlaceCountry: "IT",
      nationality: "IT",
      docType: "identity_card",
      docNumber: "E2E1234567",
      docIssuingCountry: "IT",
      confidence: "high",
    };
  }
```

- [ ] **Step 4:** Run the test → PASS (3). Then `pnpm vitest run src/lib/ai 2>&1 | tail -2` → no regressions.
- [ ] **Step 5: Commit**

```bash
git add src/lib/ai/extract-document-fields.ts src/lib/ai/__tests__/extract-bypass.test.ts
git commit -m "feat(e2e): E2E_EXTRACT_BYPASS — deterministic OCR for check-in wizard tests"
```

### Task 2: Playwright fake-media flags + extract env

**Files:**
- Modify: `playwright.config.ts`, `e2e/.env.e2e.example`, `.github/workflows/e2e.yml`

- [ ] **Step 1:** In `playwright.config.ts`, add fake-media launch args to BOTH projects. Change each project's `use` to include:

```ts
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } } },
    { name: "mobile", use: { ...devices["Pixel 5"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } } },
```

(If a shared `use.launchOptions` is cleaner, hoist to top-level `use` — but per-project is explicit and safe.)
- [ ] **Step 2:** Add `E2E_EXTRACT_BYPASS=true` to `e2e/.env.e2e.example` (next to `E2E_OTP_BYPASS`).
- [ ] **Step 3:** In `.github/workflows/e2e.yml`, add `E2E_EXTRACT_BYPASS: "true"` to the job-level `env:` block (alongside `E2E_OTP_BYPASS`). Leave `DIDIT_API_KEY` unset.
- [ ] **Step 4:** Add `E2E_EXTRACT_BYPASS=true` to the local `.env.e2e.local` (gitignored) so local runs match.
- [ ] **Step 5: Commit**

```bash
git add playwright.config.ts e2e/.env.e2e.example .github/workflows/e2e.yml
git commit -m "ci(e2e): fake-media camera flags + E2E_EXTRACT_BYPASS in CI env"
```

### Task 3: Check-in flow helpers + doc fixture

**Files:**
- Create: `e2e/helpers/checkin-flow.ts`, `e2e/fixtures/sample-id.jpg`

- [ ] **Step 1:** Create the doc fixture — a tiny valid JPEG (content irrelevant, OCR is bypassed):

```bash
# A 2x2 red JPEG via node (no external tools)
node -e 'const z=require("zlib");const b=Buffer.from("/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAr/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=","base64");require("fs").writeFileSync("e2e/fixtures/sample-id.jpg",b)'
file e2e/fixtures/sample-id.jpg  # → JPEG image data
```

If that base64 is not a valid JPEG on `file` check, regenerate with a known-good minimal JPEG (any small .jpg copied into the fixture works — the bytes are never parsed).
- [ ] **Step 2:** Create `e2e/helpers/checkin-flow.ts`:

```ts
import { Page, expect } from "@playwright/test";
import path from "node:path";
import { generateGuideToken } from "@/lib/guide-token";
import { dbQuery } from "./db";

export const E2E_DOUBLE = "e0000000-0000-4000-8000-0000000000b2";
export const VERIFIED_GUEST = "e0000000-0000-4000-8000-0000000000c1";
export const DOC_FIXTURE = path.resolve(__dirname, "../fixtures/sample-id.jpg");

/** In-process HMAC token for the stay portal (same secret as the app). */
export function guideToken(bookingId: string): string {
  return generateGuideToken(bookingId);
}

/** Seeds a confirmed booking far in the future (disjoint from widget specs'
 *  next-month windows + Wave-1 cancel's +200) and returns { id, ref }. */
export async function seedStayBooking(opts: { checkInDays?: number } = {}): Promise<{ id: string; ref: string }> {
  const days = opts.checkInDays ?? 300;
  const rows = await dbQuery<{ id: string; booking_ref: string }>(
    `insert into bookings (booking_ref, room_id, guest_id, check_in, check_out, status, total, paid)
     values ('CS-' || upper(encode(extensions.gen_random_bytes(4),'hex')),
             $1, $2, CURRENT_DATE + ${days}, CURRENT_DATE + ${days} + 1, 'confirmed', 100, 0)
     returning id, booking_ref`,
    [E2E_DOUBLE, VERIFIED_GUEST],
  );
  return { id: rows[0].id, ref: rows[0].booking_ref };
}

export async function gotoPortal(page: Page, bookingId: string, token: string) {
  await page.goto(`/stay/${bookingId}?token=${token}`);
}

export async function startCheckin(page: Page, bookingId: string, token: string) {
  await page.goto(`/stay/${bookingId}/check-in?token=${token}`);
}

export async function uploadDoc(page: Page) {
  // Step1Upload renders a file input for the document front.
  await page.locator('input[type="file"]').first().setInputFiles(DOC_FIXTURE);
}
```

IMPORTANT: every selector/step driver below the seed/token helpers is a hypothesis to validate against the real components — read `_steps/Step1Upload.tsx`, `Step1bSelfie.tsx`, `Step2Verify.tsx`, `Step4Consent.tsx`, `Step5Save.tsx`, `Step5Success.tsx` and the page's `?step=` transitions, then fill in the remaining drivers (`captureSelfie`, `advancePastSelfie`, `fillVerify`, `consent`, `waitForSuccess`) as you write Task 4 — keep ALL selectors in this one helper file. Note `@/` path alias works in Playwright via the repo's tsconfig paths IF `playwright.config.ts`/tsconfig resolves it; if `generateGuideToken` import fails under the alias, import via relative path `../../src/lib/guide-token` instead (verify and pick the one that resolves).
- [ ] **Step 3:** No commit yet — proven by Task 4.

### Task 4: Happy-path + review-badge + bad-token specs (scenarios 1, 2, 3)

**Files:**
- Create: `e2e/checkin.spec.ts`

- [ ] **Step 1:** Boot the app for iteration (PROD build — `next dev` degrades): `lsof -ti:3000 | xargs kill -9 2>/dev/null; set -a; source .env.e2e.local; export STRIPE_SECRET_KEY=sk_test_dummy; set +a; pnpm build && pnpm start -p 3000`. Then drive the wizard HEADED (`pnpm e2e checkin --project=desktop --headed`) to discover the real selectors/step transitions; encode them in `checkin-flow.ts`.
- [ ] **Step 2:** Write the three scenarios. Each seeds its own booking + token:

```ts
import { test, expect } from "@playwright/test";
import { seedStayBooking, guideToken, startCheckin, gotoPortal, uploadDoc /*, captureSelfie, fillVerify, consent, waitForSuccess */ } from "./helpers/checkin-flow";
import { dbQuery } from "./helpers/db";

test.describe("stay portal / check-in wizard", () => {
  test("single-guest happy path → manifest persisted, precheckin set", async ({ page }) => {
    const { id } = await seedStayBooking();
    const token = guideToken(id);
    await startCheckin(page, id, token);
    await uploadDoc(page);
    // …advance through selfie (fake camera) → verify (pre-filled "E2E"/"DOCUMENT")
    //   → consent → save → success (drivers from checkin-flow.ts)
    // Assert the verify step shows the canned OCR:
    // await expect(page.getByDisplayValue("E2E")).toBeVisible();
    await expect(page.getByText(/success|complet|grazie|done/i)).toBeVisible({ timeout: 30_000 });
    const bg = await dbQuery(`select * from booking_guests where booking_id = $1`, [id]);
    expect(bg.length).toBeGreaterThanOrEqual(1);
    expect(bg[0].extracted_fields).toBeTruthy();
    const bk = await dbQuery(`select precheckin_completed_at from bookings where id = $1`, [id]);
    expect(bk[0].precheckin_completed_at).toBeTruthy();
  });

  test("no Didit key → guest awaits host review (face_verified false)", async ({ page }) => {
    const { id } = await seedStayBooking();
    const token = guideToken(id);
    await startCheckin(page, id, token);
    await uploadDoc(page);
    // …complete wizard…
    await expect(page.getByText(/success|complet|grazie|done/i)).toBeVisible({ timeout: 30_000 });
    const bg = await dbQuery(`select face_verified from booking_guests where booking_id = $1`, [id]);
    // Didit unset → soft-fail "review" → not auto-approved.
    expect(bg[0].face_verified).not.toBe(true);
  });

  test("invalid token → portal shows an error, no booking data", async ({ page }) => {
    const { id, ref } = await seedStayBooking();
    await gotoPortal(page, id, "0.deadbeef");
    await expect(page.getByText(/not found|invalid|expired|errore|non trovat/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(ref)).toHaveCount(0);
  });
});
```

Fill in the wizard-advance calls from the helper. Adjust success/error copy to the real strings (read `Step5Success.tsx` + the portal error card).
- [ ] **Step 3:** Iterate until 3 × 2 projects pass. Run both projects.
- [ ] **Step 4: Commit**

```bash
git add e2e/checkin.spec.ts e2e/helpers/checkin-flow.ts e2e/fixtures/sample-id.jpg
git commit -m "feat(e2e): check-in wizard — happy path, host-review, bad token (3 scenarios)"
```

### Task 5: Companion + edit + compliance-lock specs (scenarios 4, 5, 6)

**Files:**
- Create: `e2e/checkin-states.spec.ts`
- Modify: `e2e/helpers/checkin-flow.ts` (add `seedCompanionGuest`, `markPrecheckinComplete`, `seedComplianceSubmission` helpers)

- [ ] **Step 1:** Read the companion route `src/app/api/guest-doc/[token]/route.ts` + `.../extract/route.ts` and `src/app/guest-doc/[token]/page.tsx` for the companion flow + how `booking_guests.doc_upload_token` is validated. Read how the wizard renders the "edit" entry (precheckin set) and the compliance-locked state (read `src/app/stay/[bookingId]/check-in/page.tsx` for the `complianceLocked` / pre-filled branches).
- [ ] **Step 2:** Add helpers to `checkin-flow.ts`:

```ts
/** Seeds a companion booking_guests row with a doc_upload_token; returns the token. */
export async function seedCompanionGuest(bookingId: string, token: string): Promise<string> {
  await dbQuery(
    `insert into booking_guests (booking_id, full_name, birth_date, nationality, doc_upload_token, doc_upload_token_expires_at)
     values ($1, 'E2E Companion', '1992-02-02', 'IT', $2, now() + interval '14 days')`,
    [bookingId, token],
  );
  return token;
}

export async function markPrecheckinComplete(bookingId: string) {
  await dbQuery(`update bookings set precheckin_completed_at = now() where id = $1`, [bookingId]);
}

export async function seedComplianceSubmission(bookingId: string) {
  await dbQuery(
    `insert into compliance_submissions (booking_id, authority, success, submitted_at)
     values ($1, 'alloggiati_web', true, now())`,
    [bookingId],
  );
}
```

Adapt column names to the real schema (read `\d booking_guests` + `\d compliance_submissions` via `docker exec supabase_db_<branch> psql -U postgres -d postgres -c '\d ...'`; the `authority` enum value must be valid — check migration 093).
- [ ] **Step 3:** Write `e2e/checkin-states.spec.ts`:
  - **Companion:** seed booking + a companion `booking_guests` row with a random `doc_upload_token`; visit `/guest-doc/<token>`; upload the doc fixture + advance; assert the companion's `booking_guests` row gets `extracted_fields` / `document_id` populated. (Read the companion page to confirm the URL shape — token in path vs `?token=`.)
  - **Edit after precheckin:** seed booking, `markPrecheckinComplete`, start check-in; assert the wizard enters pre-filled (the verify step shows existing data / the entry CTA reads "edit/modifica"); re-submit; assert no duplicate `booking_guests` row (count stable).
  - **Compliance lock:** seed booking, `seedComplianceSubmission`, start check-in; assert the locked-state copy is shown and the manifest edit/CTA is unavailable.
- [ ] **Step 4:** Iterate to green (3 × 2). Commit:

```bash
git add e2e/checkin-states.spec.ts e2e/helpers/checkin-flow.ts
git commit -m "feat(e2e): check-in states — companion upload, edit-after-precheckin, compliance lock"
```

### Task 6: Full-suite verify + docs + ship

**Files:**
- Modify: `e2e/README.md` (Wave 2 scenarios + the new bypass), `docs/architecture.html` (note check-in E2E coverage if a natural node exists — optional, validate JSON if edited)

- [ ] **Step 1:** Full local run against a prod build (clear stale servers first): `lsof -ti:3000 | xargs kill -9; pnpm build; (set env; pnpm start -p 3000 &)`; `pnpm e2e` → Wave 1 (28/2) + Wave 2 (12 = 6 scenarios × 2 projects) all green. Run TWICE to confirm re-runnability (global-setup clears fixture bookings; the new per-test seeds use far-future dates).
- [ ] **Step 2:** `pnpm vitest run` (all green incl. the new extract-bypass contract test), `npx tsc --noEmit`, `pnpm lint` (0 errors).
- [ ] **Step 3:** Update `e2e/README.md`: add the 6 Wave 2 scenarios, the `E2E_EXTRACT_BYPASS` contract (what it cans, double-locked off prod), the fake-camera flags, and that `DIDIT_API_KEY` stays unset (scenario 2 depends on it).
- [ ] **Step 4: Commit + push + PR**

```bash
git add e2e/README.md docs/architecture.html
git commit -m "docs(e2e): Wave 2 README + architecture note"
git push -u origin feat/e2e-wave2
```

Then: merge latest `origin/main` into the branch (resolve any conflicts in `playwright.config.ts` / `e2e.yml` / README), re-run `pnpm e2e` to confirm composition, and open the PR to main with the scenario list + the new `E2E_EXTRACT_BYPASS` prod-code change called out for review. Watch the `e2e` CI check to green before merge (first run validates the fake-camera flags + extract bypass on the runner).

---

## Self-review notes

- **Spec coverage:** bypass + contract test (Task 1), fake-camera + CI env (Task 2), helpers/fixture (Task 3), scenarios 1-3 (Task 4), scenarios 4-6 (Task 5), docs/ship (Task 6). HMAC-token auth = Task 3 `guideToken`. Didit-soft-fail = scenario 2 (no bypass, as specified).
- **Prod-code surface:** only `extract-document-fields.ts` (the bypass) — double-locked off prod, contract-tested, mirrors the established `E2E_OTP_BYPASS` pattern. Called out for review at PR time.
- **Selector hypotheses:** the wizard step drivers are explicitly marked as validate-against-component (the wizard DOM must be read at runtime); centralized in `checkin-flow.ts`. This is investigation guidance, not a placeholder.
- **Date isolation:** stay bookings seeded at `CURRENT_DATE + 300` (beyond widget next-month windows AND Wave-1 cancel's +200) → no exclusion-constraint collisions; global-setup clears them between runs.
- **Camera-flake risk:** spec's mitigation carried — assert "step advanced", not video specifics; quarantine rule applies.
