import { test, expect } from "@playwright/test";
import {
  E2E_HOTEL,
  uniqueEmail,
  uniquePhone,
  completeDatesStep,
  selectRoom,
  skipExtras,
  fillGuestInfo,
  acceptTerms,
  selectPayAtProperty,
  selectBankTransfer,
  completeOtp,
  readBookingRef,
} from "./helpers/booking-flow";
import { bookingByRef, guestByEmail, dbQuery } from "./helpers/db";

// Each test books a distinct next-month date pair so a confirmed booking from
// one test never overlaps another's room+dates (submit_booking rejects
// overlaps) and never trips the 60s room+dates+email dedup. Date pairs are
// ALSO offset per project (desktop vs mobile) since both run the same scenarios
// against the same E2E Double — without the offset the second project collides
// on the first's now-booked dates. Desktop → days 2-11, mobile → days 16-25.
function dayPair(testIndex: number): { checkInDay: number; checkOutDay: number } {
  const projectBase = test.info().project.name === "mobile" ? 16 : 2;
  const checkInDay = projectBase + testIndex * 2;
  return { checkInDay, checkOutDay: checkInDay + 1 };
}

test.describe("unpaid bookings — pay at property / bank transfer", () => {
  test("returning verified guest skips OTP", async ({ page }) => {
    const { checkInDay, checkOutDay } = dayPair(0);
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, {
      name: "E2E Verified",
      email: "e2e-verified@test.bedly.io",
      phone: "333 0000001",
    });
    await selectPayAtProperty(page);

    // Short-circuit: the seeded guest is already phone_verified, so the OTP
    // block resolves straight to "Phone verified" with no code entry.
    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Send code" })).toHaveCount(0);

    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & pay on arrival" }).click();

    const ref = await readBookingRef(page);
    const booking = await bookingByRef(ref);
    expect(booking.status).toBe("pending");
    expect(booking.pending_payment_method).toBe("on_arrival");
  });

  test("new guest must verify phone via OTP (dev code)", async ({ page }) => {
    const { checkInDay, checkOutDay } = dayPair(1);
    const email = uniqueEmail("otp");
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E New", email, phone: uniquePhone() });
    await selectPayAtProperty(page);

    // Reserve is gated until both terms ticked AND phone verified.
    await acceptTerms(page);
    const reserve = page.getByRole("button", { name: "Reserve & pay on arrival" });
    await expect(reserve).toBeDisabled();

    await completeOtp(page);
    await expect(reserve).toBeEnabled();
    await reserve.click();

    const ref = await readBookingRef(page);
    expect(ref).toMatch(/^CS-[0-9A-F]{8}$/);

    const guest = await guestByEmail(email);
    expect(guest.phone_verified).toBe(true);
  });

  test("wrong OTP code shows an error and keeps confirm disabled", async ({ page }) => {
    const { checkInDay, checkOutDay } = dayPair(2);
    const email = uniqueEmail("otp-wrong");
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E Wrong", email, phone: uniquePhone() });
    await selectPayAtProperty(page);
    await acceptTerms(page);

    await page.getByRole("button", { name: "Send code" }).click();
    const input = page.getByLabel("6-digit verification code");
    await input.waitFor({ timeout: 10_000 });
    await input.fill("111111");
    await page.getByRole("button", { name: "Verify", exact: true }).click();

    // Server rejects (code !== "000000") → "Invalid code".
    await expect(page.getByText(/invalid code/i)).toBeVisible();
    // Not verified → reserve stays disabled even though terms are ticked.
    await expect(
      page.getByRole("button", { name: "Reserve & pay on arrival" })
    ).toBeDisabled();
  });

  test("bank transfer → instructions page with IBAN", async ({ page }) => {
    const { checkInDay, checkOutDay } = dayPair(3);
    const email = uniqueEmail("bank");
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E Bank", email, phone: uniquePhone() });
    await selectBankTransfer(page);
    await completeOtp(page);
    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & get IBAN" }).click();

    await page.waitForURL(/\/booking\/bank-transfer\//, { timeout: 20_000 });
    // The page formats the IBAN in 4-char groups (formatIban) — match the
    // pretty form of IT60X0542811101000000123456.
    await expect(
      page.getByText("IT60 X054 2811 1010 0000 0123 456")
    ).toBeVisible({ timeout: 10_000 });
  });

  test("terms checkbox gates confirm; acceptance row is written", async ({ page }) => {
    const { checkInDay, checkOutDay } = dayPair(4);
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, {
      name: "E2E Verified",
      email: "e2e-verified@test.bedly.io",
      phone: "333 0000001",
    });
    await selectPayAtProperty(page);
    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });

    // Phone verified but terms not yet ticked → reserve disabled.
    const reserve = page.getByRole("button", { name: "Reserve & pay on arrival" });
    await expect(reserve).toBeDisabled();

    await acceptTerms(page);
    await expect(reserve).toBeEnabled();
    await reserve.click();

    const ref = await readBookingRef(page);
    const booking = await bookingByRef(ref);
    const agreements = await dbQuery<{ status: string; accepted_method: string }>(
      "select status, accepted_method from rental_agreements where booking_id = $1",
      [booking.id]
    );
    expect(agreements[0]).toMatchObject({ status: "accepted", accepted_method: "widget" });
  });
});
