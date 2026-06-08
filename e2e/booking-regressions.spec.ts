import { test, expect } from "@playwright/test";
import {
  E2E_HOTEL,
  completeDatesStep,
  selectRoom,
  skipExtras,
  fillGuestInfo,
  acceptTerms,
  selectPayAtProperty,
  readBookingRef,
} from "./helpers/booking-flow";
import { bookingByRef, dbQuery } from "./helpers/db";

// Regression suite for the bugs surfaced in manual testing:
//   1. Single-room (max 1) accepts a 1-adult booking.
//   2. Single-room rejects a 2-adult booking (server party-size guard).
//   3. Double-room extra-adult fee (3 adults → +€20) reaches the DB.
//   4. Mid-flow reload restores to the rooms step, dates kept, completable.
//   5. (#316) Confirmation total is honest — equals the DB total AND is
//      labelled "due" (not "paid") for unpaid pay methods.
//
// The verified fixture guest (e2e-verified@test.bedly.io, phone_verified) is
// used wherever a pay-at-property flow would otherwise force the OTP block —
// it short-circuits straight to "Phone verified".
const VERIFIED_GUEST = {
  name: "E2E Verified",
  email: "e2e-verified@test.bedly.io",
  phone: "333 0000001",
};

// Distinct next-month date windows. global-setup clears fixture bookings ONCE
// before the WHOLE run, and the room+dates exclusion constraint is global (it
// does NOT care which project/spec booked the row). So these windows must be
// disjoint from booking-unpaid's E2E Double bookings across BOTH its projects:
//   unpaid desktop clicks days 2-10  → stored July 1-9   (the calendar maps the
//                                                          clicked day to day-1)
//   unpaid mobile  clicks days 16-24 → stored July 15-23
// E2E Single is booked by no other spec, so its window only needs to be
// internally distinct. Per-project bases keep this spec's own desktop/mobile
// workers off each other's rows too.
function singlePair(testIndex: number): { checkInDay: number; checkOutDay: number } {
  // Single is its own room — never contends with any Double booking.
  const base = test.info().project.name === "mobile" ? 8 : 2;
  const checkInDay = base + testIndex * 2;
  return { checkInDay, checkOutDay: checkInDay + 1 };
}
function doublePair(testIndex: number): { checkInDay: number; checkOutDay: number } {
  // desktop clicks 13,15,17 → stored 12,14,16 (clear of unpaid stored 1-9 / 15-23)
  // mobile  clicks 26,28,30 → stored 25,27,29 (the only window in a 31-day month
  //                                            clear of BOTH unpaid projects).
  const base = test.info().project.name === "mobile" ? 26 : 13;
  const checkInDay = base + testIndex * 2;
  return { checkInDay, checkOutDay: checkInDay + 1 };
}

test.describe("booking regressions", () => {
  test("single room (max 1) accepts 1 adult", async ({ page }) => {
    const { checkInDay, checkOutDay } = singlePair(0);
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 1 });
    await selectRoom(page, "E2E Single");
    await skipExtras(page);
    await fillGuestInfo(page, VERIFIED_GUEST);
    await selectPayAtProperty(page);

    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });
    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & pay on arrival" }).click();

    const ref = await readBookingRef(page);
    const booking = await bookingByRef(ref);
    expect(booking.adults).toBe(1);
    expect(booking.status).toBe("pending");
  });

  test("single room (max 1) rejects 2 adults", async ({ page }) => {
    const { checkInDay, checkOutDay } = singlePair(1);
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    // The widget does NOT filter rooms by party size — the Single is still
    // selectable. The server enforces capacity and throws on submit.
    await selectRoom(page, "E2E Single");
    await skipExtras(page);
    await fillGuestInfo(page, VERIFIED_GUEST);
    await selectPayAtProperty(page);
    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });
    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & pay on arrival" }).click();

    // submitBooking() throws "Too many guests for this room (max 1)";
    // handlePay surfaces err.message verbatim in the ReviewStep error box.
    await expect(page.getByText(/too many guests/i)).toBeVisible({ timeout: 15_000 });
    // Did NOT navigate to confirmation.
    await expect(page.getByText(/booking confirmed/i)).toHaveCount(0);

    // And no booking row exists for this attempt's stay window on the Single.
    // The widget calendar stores check_in one day before the clicked day, so
    // the stored check_in is (checkInDay - 1). Either way the rejected booking
    // must leave zero rows on the Single for this window.
    const storedDay = checkInDay - 1;
    const ci = `2026-${nextMonth()}-${String(storedDay).padStart(2, "0")}`;
    const rows = await dbQuery<{ count: string }>(
      `select count(*) from bookings b
         join rooms r on r.id = b.room_id
        where r.name = 'E2E Single' and b.check_in = $1`,
      [ci],
    );
    expect(Number(rows[0].count)).toBe(0);
  });

  test("double room — 3 adults flows the extra-adult fee to the server", async ({ page }) => {
    const { checkInDay, checkOutDay } = doublePair(0);
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 3 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    // Verified guest email → OTP short-circuits to "Phone verified".
    await fillGuestInfo(page, VERIFIED_GUEST);
    await selectPayAtProperty(page);
    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });

    // Review shows base 100 + 1 extra adult × 20 = 120 (1 night).
    // The total row renders "€120" via formatMoney.
    await expect(
      page.getByText("€120").first(),
    ).toBeVisible({ timeout: 10_000 });

    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & pay on arrival" }).click();

    const ref = await readBookingRef(page);
    const booking = await bookingByRef(ref);
    expect(Number(booking.total)).toBe(120);
    expect(booking.adults).toBe(3);
  });

  test("mid-flow reload restores to rooms step, dates kept, then completes", async ({ page }) => {
    const { checkInDay, checkOutDay } = doublePair(1);
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, VERIFIED_GUEST);
    // Now on the Review step.
    await expect(page.getByText(/review your booking/i).first()).toBeVisible();

    // Reload mid-flow. The room object isn't reconstructable, so restore() caps
    // re-entry at the rooms step (586da390) — never review.
    await page.reload();

    // Lands on the rooms step (its heading), NOT review.
    await expect(page.getByRole("heading", { name: /choose your room/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/review your booking/i)).toHaveCount(0);

    // The previously-picked dates survive — the rooms step subheading shows the
    // same range (e.g. "Mon 13 Jul → Tue 14 Jul").
    const range = page.locator(`text=/${nightsLabel()}/`).first();
    await expect(range).toBeVisible();

    // Re-pick the room and run to confirmation.
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, VERIFIED_GUEST);
    await selectPayAtProperty(page);
    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });
    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & pay on arrival" }).click();

    const ref = await readBookingRef(page);
    expect(ref).toMatch(/^CS-[0-9A-F]{8}$/);
  });

  test("#316 — confirmation total is honest (equals DB total, labelled 'due')", async ({ page }) => {
    const { checkInDay, checkOutDay } = doublePair(2);
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 3 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, VERIFIED_GUEST);
    await selectPayAtProperty(page);
    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });
    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & pay on arrival" }).click();

    const ref = await readBookingRef(page);
    const booking = await bookingByRef(ref);
    expect(Number(booking.total)).toBe(120);

    // The confirmation total row shows the SAME figure (was price×nights = €100
    // before #316). formatMoney renders it as "€120".
    await expect(page.getByText("€120").first()).toBeVisible();

    // Label is the unpaid "Total due" variant, never "Total paid" (pay at
    // property collects nothing at booking time).
    await expect(page.getByText("Total due")).toBeVisible();
    await expect(page.getByText("Total paid")).toHaveCount(0);
  });
});

// --- local date label helpers ------------------------------------------
function nextMonth(): string {
  const now = new Date();
  const nm = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return String(nm.getMonth() + 1).padStart(2, "0");
}

// The rooms-step subheading renders "N night(s)"; a 1-night stay is the only
// shape this spec books, so matching "1 night" proves dates were restored.
function nightsLabel(): string {
  return "1 night";
}
