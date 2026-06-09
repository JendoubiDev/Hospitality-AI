import { Page, expect } from "@playwright/test";
import path from "node:path";
import { generateGuideToken } from "@/lib/guide-token";
import { dbQuery } from "./db";

// Seed fixtures (created in e2e/fixtures/seed.sql, shared with Wave 1).
export const E2E_DOUBLE = "e0000000-0000-4000-8000-0000000000b2"; // room "E2E Double"
export const VERIFIED_GUEST = "e0000000-0000-4000-8000-0000000000c1"; // e2e-verified@test.bedly.io

// A tiny valid JPEG. Bytes are never parsed — the OCR step is bypassed via
// E2E_EXTRACT_BYPASS, so any image-typed file satisfies the route's MIME gate.
export const DOC_FIXTURE = path.resolve(__dirname, "../fixtures/sample-id.jpg");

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
  opts: { checkInDays?: number } = {},
): Promise<{ id: string; ref: string }> {
  // Each test seeds its own one-night window. Tests run in parallel against the
  // SAME room, which has a no-overlap exclusion constraint, so a fixed offset
  // would collide. Pick a far-future 2-day slot at random and retry on the
  // overlap conflict. The ceiling is bookings_checkout_max_future (CURRENT_DATE
  // + 2 years), so check_in must stay ≤ ~728 → band 200..700 stepped by 2.
  const pickDays = () =>
    opts.checkInDays ?? 200 + Math.floor(Math.random() * 250) * 2;

  for (let attempt = 0; attempt < 8; attempt++) {
    const days = pickDays();
    try {
      const rows = await dbQuery<{ id: string; booking_ref: string }>(
        `insert into bookings
           (booking_ref, room_id, guest_id, check_in, check_out, status, total, paid, adults, children)
         values ('CS-' || upper(encode(extensions.gen_random_bytes(4),'hex')),
                 $1, $2, CURRENT_DATE + ${days}, CURRENT_DATE + ${days} + 1,
                 'confirmed', 100, 0, 1, 0)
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

export async function startCheckin(page: Page, bookingId: string, token: string) {
  await primeCookieConsent(page);
  await page.goto(`/stay/${bookingId}/check-in?token=${encodeURIComponent(token)}`);
  // Step1Upload's title is the first stable wizard anchor. (On desktop the
  // wizard is replaced by a phone-handoff QR — see RequirePhone — so these
  // wizard-driving helpers only make sense on the mobile project.)
  await expect(page.getByRole("heading", { name: /get you checked in/i }))
    .toBeVisible({ timeout: 20_000 });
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
  // its (always-present) file input.
  const fileInput = page.locator('input[type="file"]').first();
  await expect(fileInput).toBeAttached({ timeout: 10_000 });
  await fileInput.setInputFiles(DOC_FIXTURE);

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
  await selfieInput.setInputFiles(DOC_FIXTURE);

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
