import { Page, Locator, expect } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
import { generateGuideToken } from "@/lib/guide-token";
import { generateBookingGuestToken } from "@/lib/booking-guests/token";
import { dbQuery } from "./db";

// Property that owns the E2E rooms (from e2e/fixtures/seed.sql). Needed for
// compliance_submissions.property_id (NOT NULL).
export const E2E_PROPERTY = "e0000000-0000-4000-8000-0000000000a1";

// Seed fixtures (created in e2e/fixtures/seed.sql, shared with Wave 1).
export const E2E_DOUBLE = "e0000000-0000-4000-8000-0000000000b2"; // room "E2E Double"
export const VERIFIED_GUEST = "e0000000-0000-4000-8000-0000000000c1"; // e2e-verified@test.bedly.io

// A tiny valid JPEG. Bytes are never parsed — the OCR step is bypassed via
// E2E_EXTRACT_BYPASS, so any image-typed file satisfies the route's MIME gate.
export const DOC_FIXTURE = path.resolve(__dirname, "../fixtures/sample-id.jpg");

/**
 * setFile — inject a file into a React-controlled `input[type=file]`.
 *
 * Uses a browser-native DataTransfer approach (pure JS, no CDP) rather than
 * Playwright's `setInputFiles` (which uses CDP and can miss React's synthetic
 * event delegation on Linux headless Chromium with sr-only inputs).
 *
 * Approach: read the file bytes in Node, pass them to `page.evaluate`, create
 * a File + DataTransfer in the browser context, assign it to the input, and
 * dispatch `input`/`change` events. React 18 listens on the root via delegation
 * and picks up these events from real browser APIs.
 */
async function setFile(locator: Locator, filePath: string) {
  const bytes = Array.from(fs.readFileSync(filePath));
  const fileName = path.basename(filePath);
  await locator.evaluate(
    (input: HTMLInputElement, { bytes, name }) => {
      const uint8 = new Uint8Array(bytes);
      const file = new File([uint8], name, { type: "image/jpeg" });
      const dt = new DataTransfer();
      dt.items.add(file);
      Object.defineProperty(input, "files", { value: dt.files, configurable: true, writable: false });
      input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true }));
      input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
    },
    { bytes, name: fileName },
  );
}

/** In-process HMAC token for the stay portal — same secret + scheme the app
 *  uses (GUIDE_TOKEN_SECRET). Lets tests mint a valid `?token=` without a
 *  network round-trip. */
export function guideToken(bookingId: string): string {
  return generateGuideToken(bookingId);
}

/**
 * Seeds a single-guest confirmed booking far in the future and returns
 * { id, ref }.
 *
 *  - `adults=1, children=0` is REQUIRED: the bookings table defaults adults to
 *    2, which would put the wizard on the multi-guest path (post-consent it
 *    redirects to /stay/[id]/guests instead of the success screen). Forcing 1
 *    keeps the booker on the single-guest happy path.
 *  - CURRENT_DATE + 300 sits beyond the widget specs' next-month windows AND
 *    Wave-1 cancel's +200, so the room+dates exclusion constraint never
 *    collides. global-setup clears these fixture bookings between runs.
 */
export async function seedStayBooking(
  opts: { checkInDays?: number; adults?: number } = {},
): Promise<{ id: string; ref: string }> {
  // Each test seeds its own one-night window. Tests run in parallel against the
  // SAME room, which has a no-overlap exclusion constraint, so a fixed offset
  // would collide. Pick a far-future 2-day slot at random and retry on the
  // overlap conflict. The ceiling is bookings_checkout_max_future (CURRENT_DATE
  // + 2 years), so check_in must stay ≤ ~728 → band 200..700 stepped by 2.
  const pickDays = () =>
    opts.checkInDays ?? 200 + Math.floor(Math.random() * 250) * 2;
  // Default 1 (single-guest happy path). Pass adults>1 for the companion
  // scenario (the wizard's expectedHeadcount then expects extra guests, and
  // a seeded companion booking_guests row uploads via /guest-doc/[token]).
  const adults = opts.adults ?? 1;

  for (let attempt = 0; attempt < 8; attempt++) {
    const days = pickDays();
    try {
      const rows = await dbQuery<{ id: string; booking_ref: string }>(
        `insert into bookings
           (booking_ref, room_id, guest_id, check_in, check_out, status, total, paid, adults, children)
         values ('CS-' || upper(encode(extensions.gen_random_bytes(4),'hex')),
                 $1, $2, CURRENT_DATE + ${days}, CURRENT_DATE + ${days} + 1,
                 'confirmed', 100, 0, ${adults}, 0)
         returning id, booking_ref`,
        [E2E_DOUBLE, VERIFIED_GUEST],
      );
      return { id: rows[0].id, ref: rows[0].booking_ref };
    } catch (err) {
      // Overlap / exclusion conflict → another concurrent seed took this slot.
      // Retry with a fresh random offset. Re-throw anything else.
      const msg = String((err as Error)?.message ?? "");
      const overlap =
        /not available|overlap|exclusion|conflicting key|bookings_no_overlap/i.test(msg);
      if (!overlap || opts.checkInDays !== undefined || attempt === 7) throw err;
    }
  }
  throw new Error("seedStayBooking: exhausted slot retries");
}

/**
 * Pre-accept the cookie banner. Belt-and-suspenders: the banner is now
 * suppressed on /stay/* (added to CookieBanner HIDDEN_PATH_PREFIXES alongside
 * /book and /guide), so it no longer intercepts the wizard's bottom buttons.
 * Kept as a harmless guard in case that suppression list regresses. Must run
 * before navigation, so callers invoke this prior to page.goto.
 */
async function primeCookieConsent(page: Page) {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem("bedly-cookie-consent", "accepted");
    } catch {
      /* storage blocked — banner dismissal handled by the test if it appears */
    }
  });
}

export async function gotoPortal(page: Page, bookingId: string, token: string) {
  await primeCookieConsent(page);
  await page.goto(`/stay/${bookingId}?token=${encodeURIComponent(token)}`);
}

export async function startCheckin(
  page: Page,
  bookingId: string,
  token: string,
  opts: { expectUpload?: boolean } = {},
) {
  await primeCookieConsent(page);
  await page.goto(`/stay/${bookingId}/check-in?token=${encodeURIComponent(token)}`);
  // Step1Upload's title is the first stable wizard anchor on the happy path.
  // (On desktop the wizard is replaced by a phone-handoff QR — see
  // RequirePhone — so these wizard-driving helpers only make sense on mobile.)
  // The compliance-lock and edit-after-precheckin states return BEFORE the
  // upload step (locked card / already-completed summary), so callers opt out
  // of the upload-heading assertion with `expectUpload: false`.
  if (opts.expectUpload !== false) {
    await expect(page.getByRole("heading", { name: /get you checked in/i }))
      .toBeVisible({ timeout: 20_000 });
  }
}

/**
 * Step 1 — document upload.
 *
 * Step1Upload renders a docType Select, then a DocSlot whose CameraCapture
 * (with the fake-media stream) always carries an `input[type=file]`. We pick
 * passport (single-sided, so no back slot to fill) and feed the fixture
 * straight to that file input — deterministic, no live-camera frame timing.
 */
export async function uploadDoc(page: Page) {
  // Open the docType Select (Radix) and choose Passport (single-sided).
  await page.locator("#docType").click();
  await page.getByRole("option", { name: /passport/i }).click();

  // The DocSlot renders only after a docType is chosen. Feed the fixture into
  // its (always-present) file input. setFile() uses a browser-native DataTransfer
  // approach after setInputFiles to ensure React's event delegation picks it up
  // on Linux headless CI (where CDP-only dispatch can miss sr-only inputs).
  const fileInput = page.locator('input[type="file"]').first();
  await expect(fileInput).toBeAttached({ timeout: 10_000 });
  await setFile(fileInput, DOC_FIXTURE);

  // Front photo accepted → Continue enables.
  const cont = page.getByRole("button", { name: /^continue$/i });
  await expect(cont).toBeEnabled({ timeout: 10_000 });
  await cont.click();
}

/**
 * Step 1b — selfie.
 *
 * VideoSelfieCapture keeps a hidden `input[type=file]` available in every
 * state (including the live preview). Choosing a file emits the captured
 * frame with an empty video blob — the deterministic path that avoids the
 * 3-second MediaRecorder timing. extract-doc only needs the selfie frame;
 * the empty blob means Step5Save has nothing to upload but still advances.
 * After the frame is captured the step shows its own Continue → submits to
 * extract-doc (OCR bypassed).
 */
export async function captureSelfie(page: Page) {
  // Wait for the selfie step to mount (camera "starting"/"live" both render
  // the file input).
  const selfieInput = page.locator('input[type="file"]').first();
  await expect(selfieInput).toBeAttached({ timeout: 15_000 });
  await setFile(selfieInput, DOC_FIXTURE);

  // Submit the selfie → extract-doc. The step's Continue enables once a frame
  // is in hand.
  const cont = page.getByRole("button", { name: /^continue$/i });
  await expect(cont).toBeEnabled({ timeout: 10_000 });
  await cont.click();
}

/**
 * Step 2 — verify the OCR-prefilled fields.
 *
 * With E2E_EXTRACT_BYPASS the form arrives pre-filled with the canned values
 * ("E2E" / "DOCUMENT", IT nationality, identity_card, …). Everything required
 * is present EXCEPT residenceCountry (the real extraction can't read it off a
 * document, so the wizard leaves it blank by design). We fill it, then Continue.
 */
export async function fillVerify(page: Page) {
  // Assert the bypass prefill landed.
  await expect(page.locator("#fname")).toHaveValue("E2E");
  await expect(page.locator("#lname")).toHaveValue("DOCUMENT");

  // residenceCountry (#rc) is the one required field extraction can't supply.
  await page.locator("#rc").click();
  await page.getByRole("option", { name: /^italy$/i }).click();

  const cont = page.getByRole("button", { name: /^continue$/i });
  await expect(cont).toBeEnabled({ timeout: 10_000 });
  await cont.click();
}

/** Step 4 — GDPR consent + submit (manifest PATCH). */
export async function consent(page: Page) {
  await page.locator("#gdpr").click();
  await page.getByRole("button", { name: /confirm & finish check-?in/i }).click();
}

/** Wait for the terminal success screen ("All set!"). It auto-redirects to the
 *  portal after ~2.5s, so assert promptly. */
export async function waitForSuccess(page: Page) {
  await expect(page.getByRole("heading", { name: /all set/i })).toBeVisible({
    timeout: 30_000,
  });
}

// ─── Task 5 — check-in state helpers ────────────────────────────────────────

/**
 * Seeds a companion booking_guests row and returns its valid HMAC
 * doc_upload_token (the `/guest-doc/[token]` page + /extract validate the
 * token against the row id via validateBookingGuestToken, so the token must
 * be minted AFTER the row exists with generateBookingGuestToken(rowId)).
 *
 * Required NOT-NULL columns: full_name, birth_date, nationality, is_minor.
 * Adult (is_minor=false) so the companion drives the full doc+selfie flow.
 */
export async function seedCompanionGuest(
  bookingId: string,
): Promise<{ guestId: string; token: string }> {
  const rows = await dbQuery<{ id: string }>(
    `insert into booking_guests
       (booking_id, full_name, birth_date, nationality, is_minor)
     values ($1, 'E2E Companion', '1992-02-02', 'IT', false)
     returning id`,
    [bookingId],
  );
  const guestId = rows[0].id;
  const { token, expiresAt } = generateBookingGuestToken(guestId);
  await dbQuery(
    `update booking_guests
       set doc_upload_token = $1, doc_upload_token_expires_at = $2
     where id = $3`,
    [token, expiresAt.toISOString(), guestId],
  );
  return { guestId, token };
}

/** Stamps bookings.precheckin_completed_at so the wizard shows the
 *  "already completed" summary (edit entry) instead of restarting at upload. */
export async function markPrecheckinComplete(bookingId: string) {
  await dbQuery(
    `update bookings set precheckin_completed_at = now() where id = $1`,
    [bookingId],
  );
}

/**
 * Seeds a successful compliance submission so /api/stay reports
 * complianceLocked=true (any compliance_submissions row with success=true for
 * the booking). property_id is NOT NULL; authority must satisfy the check
 * constraint (alloggiati_web | ros1000 | manual_override).
 */
export async function seedComplianceSubmission(bookingId: string) {
  await dbQuery(
    `insert into compliance_submissions
       (booking_id, property_id, authority, success, submitted_at)
     values ($1, $2, 'alloggiati_web', true, now())`,
    [bookingId, E2E_PROPERTY],
  );
}

/** Navigate to the companion self-service upload page (token in PATH). It is
 *  RequirePhone-gated like the wizard, so only the mobile project renders it. */
export async function gotoGuestDoc(page: Page, token: string) {
  await primeCookieConsent(page);
  await page.goto(`/guest-doc/${encodeURIComponent(token)}`);
}

/**
 * Drives the companion mini-wizard (doc → selfie → review → done):
 *  1. pick Passport (single-sided) + feed the fixture into the front FilePicker
 *  2. selfie: the VideoSelfieCapture file-input fallback emits a frame, then
 *     the page's "Submit selfie" confirm runs /extract (OCR bypassed)
 *  3. review: tick consent, "Confirm & submit" → POST /guest-doc/[token]
 * Ends on the "All done!" screen.
 */
export async function completeGuestDoc(page: Page) {
  // Step 1 — document type + front photo.
  await page.locator("#guestDocType").click();
  await page.getByRole("option", { name: /passport/i }).click();
  const frontInput = page.locator('input[type="file"]').first();
  await expect(frontInput).toBeAttached({ timeout: 10_000 });
  await setFile(frontInput, DOC_FIXTURE);
  await page.getByRole("button", { name: /continue/i }).click();

  // Step 2 — selfie. Wait for the selfie step heading so we don't race the
  // camera mount. The fake camera stream is live; rather than depend on the
  // 3s MediaRecorder, feed the hidden file-input fallback (VideoSelfieCapture
  // always renders it) which emits a frame with an empty video blob.
  await expect(page.getByRole("heading", { name: /take a selfie/i })).toBeVisible({
    timeout: 15_000,
  });
  const selfieInput = page.locator('input[type="file"]').first();
  await expect(selfieInput).toBeAttached({ timeout: 15_000 });
  await setFile(selfieInput, DOC_FIXTURE);
  // Preview screen → "Submit selfie" runs /extract (OCR bypassed → canned
  // fields). Wait for the confirm button before clicking — under parallel load
  // the preview can lag a frame behind setInputFiles.
  const submitSelfie = page.getByRole("button", { name: /submit selfie/i });
  await expect(submitSelfie).toBeVisible({ timeout: 15_000 });
  await submitSelfie.click();

  // Step 3 — review + consent. The consent checkbox has no id; it's the only
  // checkbox on the review card.
  await expect(page.getByRole("heading", { name: /review your details/i })).toBeVisible({
    timeout: 30_000,
  });
  await page.locator('input[type="checkbox"]').check();
  await page.getByRole("button", { name: /confirm & submit/i }).click();

  await expect(page.getByRole("heading", { name: /all done/i })).toBeVisible({
    timeout: 30_000,
  });
}
