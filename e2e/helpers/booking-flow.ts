import { Page, expect } from "@playwright/test";

// -----------------------------------------------------------------------
// Fixture IDs — valid RFC-4122 v4 (4/8 nibbles); see e2e/fixtures/seed.sql
// for why the version/variant nibbles matter (the booking POST validates
// room_id with Zod 4 `z.string().uuid()`).
// -----------------------------------------------------------------------
export const E2E_HOTEL = "e0000000-0000-4000-8000-0000000000a1";
export const E2E_NO_CHANNEL = "e0000000-0000-4000-8000-0000000000a2";

export function uniqueEmail(tag: string) {
  return `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@test.bedly.io`;
}

/** Unique phone per call — the OTP per-phone limit is bypassed under
 *  E2E_OTP_BYPASS, but keeping numbers distinct also keeps the guests
 *  table tidy and avoids any cross-test phone collisions. Returns the
 *  local part the widget's phone input expects (prefix is added by the
 *  country-code Select, default +39). */
export function uniquePhone() {
  // 333 + 7 digits derived from the clock; always 10 digits, valid length.
  const n = String(Date.now()).slice(-7);
  return `333 ${n}`;
}

// --- Date helpers ------------------------------------------------------
// react-day-picker renders each day as a <button> whose accessible name is
// e.g. "Wednesday, July 10th, 2026". We navigate forward one month (always
// fully in the future / selectable) and match days by that ordinal label,
// scoped by month name so trailing/leading outside-days never collide.
function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function nextMonthMeta() {
  const now = new Date();
  const nm = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return {
    monthName: nm.toLocaleDateString("en-US", { month: "long" }),
    year: nm.getFullYear(),
  };
}

function dayButtonLabel(day: number): RegExp {
  const { monthName, year } = nextMonthMeta();
  return new RegExp(`${monthName} ${ordinal(day)}, ${year}`);
}

/**
 * DateStep: navigate to next month, pick check-in/check-out day numbers, set
 * the adults count (store default is 2 → click minus/plus to reach target),
 * then Continue. Children left at 0.
 */
export async function completeDatesStep(
  page: Page,
  opts: { checkInDay?: number; checkOutDay?: number; adults?: number } = {}
) {
  const { checkInDay = 10, checkOutDay = 11, adults = 1 } = opts;
  await expect(page.getByText(/select your dates/i).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Go to the Next Month" }).click();
  await page.getByRole("button", { name: dayButtonLabel(checkInDay) }).click();
  await page.getByRole("button", { name: dayButtonLabel(checkOutDay) }).click();

  // Party size — store default is 2 adults.
  for (let i = 2; i > adults; i--) {
    await page.getByRole("button", { name: "Decrease adults" }).click();
  }
  for (let i = 2; i < adults; i++) {
    await page.getByRole("button", { name: "Increase adults" }).click();
  }

  // The Continue CTA reads "Continue · From €X" when a price is known, plain
  // "Continue" otherwise — both match /continue/i.
  await page.getByRole("button", { name: /continue/i }).click();
}

/**
 * RoomStep: select a room by name, then advance. Note: when a property has a
 * single bookable unit the widget auto-skips this step — the E2E Hotel has
 * two rooms, so the picker always renders here.
 */
export async function selectRoom(page: Page, roomName: string) {
  await page.getByText(roomName, { exact: true }).first().click();
  await page.getByRole("button", { name: /continue|select a room/i }).click();
}

/**
 * ExtrasStep: the E2E Hotel seeds no extras. Since #382 the widget AUTO-SKIPS
 * the extras step for properties with no active extras — the step never renders
 * and the flow advances straight past it (arrival-time also auto-skips with no
 * late-checkin tiers → lands on Guest Info, whose CTA is "Review Booking"). So
 * click the extras CTA only if the step actually shows; otherwise no-op. Keyed
 * on the extras-specific "Skip — No extras" label so it can never match another
 * step's generic "Continue" during the auto-skip transition.
 */
export async function skipExtras(page: Page) {
  const cta = page.getByRole("button", { name: /skip — no extras/i }).first();
  try {
    await cta.waitFor({ state: "visible", timeout: 2500 });
    await cta.click();
  } catch {
    // Extras step was auto-skipped — already on the next step.
  }
}

/**
 * GuestInfoStep: fill name / email / phone (birth date + nationality are NOT
 * required for the step's validity gate, so we skip them), then "Review
 * Booking". The phone input takes the local part only; the +39 prefix comes
 * from the country Select.
 */
export async function fillGuestInfo(
  page: Page,
  g: { name: string; email: string; phone?: string }
) {
  await page.locator("#guest-name").fill(g.name);
  await page.locator("#guest-email").fill(g.email);
  if (g.phone) await page.locator("#guest-phone").fill(g.phone);
  await page.getByRole("button", { name: /review booking/i }).click();
  await expect(page.getByText(/review your booking/i).first()).toBeVisible({ timeout: 10_000 });
}

// --- ReviewStep helpers ------------------------------------------------
export async function selectPayAtProperty(page: Page) {
  // i18n EN: "Pay at the property"
  await page.getByText("Pay at the property").first().click();
}

export async function selectBankTransfer(page: Page) {
  // i18n EN: "Bank transfer (IBAN)"
  await page.getByText(/Bank transfer/i).first().click();
}

export async function acceptTerms(page: Page) {
  await page.locator("#accept-terms").click();
}

/**
 * Complete the inline phone-OTP block. Only mounted after picking an unpaid
 * pay option for a non-verified guest. With E2E_OTP_BYPASS the send route
 * reports dev_mode and the check route accepts "000000".
 */
export async function completeOtp(page: Page) {
  await page.getByRole("button", { name: "Send code" }).click();
  const input = page.getByLabel("6-digit verification code");
  await input.waitFor({ timeout: 10_000 });
  await input.fill("000000");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });
}

/** ConfirmationStep renders the server booking_ref ("CS-XXXXXXXX") in a
 *  Badge. Read it precisely rather than regex-scraping the whole page. */
export async function readBookingRef(page: Page): Promise<string> {
  await expect(page.getByText(/booking confirmed/i)).toBeVisible({ timeout: 20_000 });
  const ref = await page.getByText(/^CS-[0-9A-F]{8}$/).first().innerText();
  return ref.trim();
}
