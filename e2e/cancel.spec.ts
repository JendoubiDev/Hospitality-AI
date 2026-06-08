import { test, expect } from "@playwright/test";
import { bookingByRef, dbQuery } from "./helpers/db";

const E2E_DOUBLE = "e0000000-0000-4000-8000-0000000000b2";
const VERIFIED_EMAIL = "e2e-verified@test.bedly.io";
const VERIFIED_GUEST = "e0000000-0000-4000-8000-0000000000c1";

// Both bookings are seeded directly via SQL rather than through the widget.
// This spec exercises the CANCEL flow + refund-tier rendering — booking
// creation is already covered end-to-end by booking-unpaid.spec.ts. Seeding
// keeps the cancel spec fast and deterministic (no heavy widget booking under
// 2-worker contention) and lets each test pin the exact check-in date the
// refund tier depends on. No cancellation_policy_snapshot is set, so
// cancel-info's readPolicy falls back to the property's live settings policy
// (100% refund until 2 days before check-in, 0% after) — what we assert on.
// Per-project check-in dates keep the two workers off the room+dates exclusion
// constraint (which covers pending/confirmed rows alike).
async function seedBooking(checkInExpr: string): Promise<string> {
  const rows = await dbQuery<{ booking_ref: string }>(
    `insert into bookings
       (booking_ref, room_id, guest_id, check_in, check_out, status, total, paid)
     values
       ('CS-' || upper(encode(extensions.gen_random_bytes(4), 'hex')),
        $1, $2, ${checkInExpr}, ${checkInExpr} + 1, 'confirmed', 100.00, 0)
     returning booking_ref`,
    [E2E_DOUBLE, VERIFIED_GUEST]
  );
  const ref = rows[0].booking_ref;
  expect(ref).toMatch(/^CS-[0-9A-F]{8}$/);
  return ref;
}

test.describe("booking cancellation — refund tiers + cancelled state", () => {
  test("cancel inside the free window → full-refund branch, booking cancelled", async ({
    page,
  }) => {
    // Far-future check-in (well past D-2) → the 100% refund tier applies.
    // Use +200/+210 days, NOT +30: the other spec files book this same room
    // (E2E Double) on NEXT-MONTH dates via the widget, and CURRENT_DATE+30
    // lands inside that window on most calendar days → collides on the
    // bookings_no_overlap exclusion constraint (CI caught this; it passed
    // locally only because that day's +30 happened to miss). +200 is beyond
    // any next-month widget window and SQL-seeded so no date-picker cap
    // applies. Distinct per project so the two workers don't collide.
    const checkInExpr =
      test.info().project.name === "mobile" ? "CURRENT_DATE + 210" : "CURRENT_DATE + 200";
    const ref = await seedBooking(checkInExpr);

    await page.goto(`/booking/cancel?ref=${ref}`);
    await expect(
      page.getByRole("heading", { name: "Cancel Booking" })
    ).toBeVisible({ timeout: 15_000 });
    // Full-refund branch copy: "Full refund: €X.XX" + the green CTA. cancel-info
    // computes the refund off paid||total, so total=100 advertises the 100% tier.
    await expect(page.getByText(/Full refund:/)).toBeVisible();
    const cta = page.getByRole("button", { name: /Cancel & get .* refund/ });
    await expect(cta).toBeVisible();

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
    // check_in = tomorrow (desktop) / today (mobile) — both inside the 48h
    // no-refund window.
    const checkInExpr =
      test.info().project.name === "mobile" ? "CURRENT_DATE" : "CURRENT_DATE + 1";
    const ref = await seedBooking(checkInExpr);

    await page.goto(`/booking/cancel?ref=${ref}`);
    await expect(
      page.getByRole("heading", { name: "Cancel Booking" })
    ).toBeVisible({ timeout: 15_000 });
    // No-refund branch copy: the warning block's "No refund" headline (exact, to
    // avoid colliding with the policy-tier line "No refund after …") + the
    // "Cancel without refund" CTA the zero-refund branch renders.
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
