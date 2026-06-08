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

const E2E_DOUBLE = "e0000000-0000-4000-8000-0000000000b2";
const VERIFIED_EMAIL = "e2e-verified@test.bedly.io";
const VERIFIED_GUEST = "e0000000-0000-4000-8000-0000000000c1";

// --- Date windows for the in-window (test 1) booking ------------------------
// The widget maps a CLICKED day to stored check_in = clickedDay − 1 (see
// booking-regressions notes). E2E Double's already-occupied STORED windows:
//   unpaid    desktop  1-9     mobile 15-23
//   regress.  desktop  12,14,16 mobile 25,27,29
// Cancel test 1 books E2E Double too, so its window must be disjoint across
// BOTH projects. Desktop click 11→12 (stored 10-11); mobile click 13→14
// (stored 12-13). Both sit in next month — far past D-2 → the 100% refund tier
// applies (policy: 100% until 2 days before check-in, 0% after).
function inWindowPair(): { checkInDay: number; checkOutDay: number } {
  const checkInDay = test.info().project.name === "mobile" ? 13 : 11;
  return { checkInDay, checkOutDay: checkInDay + 1 };
}

test.describe("booking cancellation — refund tiers + cancelled state", () => {
  test("cancel inside the free window → full-refund branch, booking cancelled", async ({
    page,
  }) => {
    // Book E2E Double via pay-at-property for the seeded already-verified guest
    // (OTP short-circuits). Next-month dates are far before D-2.
    const { checkInDay, checkOutDay } = inWindowPair();
    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 2 });
    await selectRoom(page, "E2E Double");
    await skipExtras(page);
    await fillGuestInfo(page, {
      name: "E2E Verified",
      email: VERIFIED_EMAIL,
      phone: "333 0000001",
    });
    await selectPayAtProperty(page);
    await expect(page.getByText("Phone verified")).toBeVisible({ timeout: 10_000 });
    await acceptTerms(page);
    await page.getByRole("button", { name: "Reserve & pay on arrival" }).click();

    const ref = await readBookingRef(page);

    // The cancel page reads cancel-info which computes the refund off total
    // (paid||total), so even an unpaid pay-at-property booking advertises the
    // 100% tier when far before D-2.
    await page.goto(`/booking/cancel?ref=${ref}`);
    await expect(
      page.getByRole("heading", { name: "Cancel Booking" })
    ).toBeVisible({ timeout: 15_000 });
    // Full-refund branch copy: "Full refund: €X.XX" + the green CTA.
    await expect(page.getByText(/Full refund:/)).toBeVisible();
    const cta = page.getByRole("button", { name: /Cancel & get .* refund/ });
    await expect(cta).toBeVisible();

    // Verify email → cancel.
    await page.locator("#cancel-email").fill(VERIFIED_EMAIL);
    await cta.click();

    await expect(page.getByRole("heading", { name: "Booking Cancelled" })).toBeVisible({
      timeout: 15_000,
    });

    const booking = await bookingByRef(ref);
    expect(booking.status).toBe("cancelled");
  });

  test("cancel past the free window → no-refund branch, still cancellable", async ({
    page,
  }) => {
    // The widget only books future dates and offsets stored check_in by −1, so
    // booking INSIDE D-2 through the UI is awkward. Insert a pending booking
    // directly with check_in = tomorrow (desktop) / today (mobile) — both land
    // inside the 48h no-refund window. Per-project dates keep the two workers
    // off the room+dates exclusion constraint (pending rows are constrained).
    // No cancellation_policy_snapshot column is set: cancel-info's readPolicy
    // falls back to the property's live settings policy (100% until D-2 / 0%
    // after), which is exactly what we want to assert against.
    const checkInExpr =
      test.info().project.name === "mobile" ? "CURRENT_DATE" : "CURRENT_DATE + 1";

    const rows = await dbQuery<{ booking_ref: string }>(
      `insert into bookings
         (booking_ref, room_id, guest_id, check_in, check_out, status, total, paid)
       values
         ('CS-' || upper(encode(extensions.gen_random_bytes(4), 'hex')),
          $1, $2, ${checkInExpr}, ${checkInExpr} + 1, 'pending', 100.00, 0)
       returning booking_ref`,
      [E2E_DOUBLE, VERIFIED_GUEST]
    );
    const ref = rows[0].booking_ref;
    expect(ref).toMatch(/^CS-[0-9A-F]{8}$/);

    await page.goto(`/booking/cancel?ref=${ref}`);
    await expect(
      page.getByRole("heading", { name: "Cancel Booking" })
    ).toBeVisible({ timeout: 15_000 });
    // No-refund branch copy: the warning block's "No refund" headline (exact,
    // to avoid colliding with the policy-tier line "No refund after …") + the
    // "Cancel without refund" CTA that the zero-refund branch renders.
    await expect(page.getByText("No refund", { exact: true })).toBeVisible();
    const cta = page.getByRole("button", { name: "Cancel without refund" });
    await expect(cta).toBeVisible();

    await page.locator("#cancel-email").fill(VERIFIED_EMAIL);
    await cta.click();

    await expect(page.getByRole("heading", { name: "Booking Cancelled" })).toBeVisible({
      timeout: 15_000,
    });

    const booking = await bookingByRef(ref);
    expect(booking.status).toBe("cancelled");
  });
});
