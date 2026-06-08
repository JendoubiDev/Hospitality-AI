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
} from "./helpers/booking-flow";
import { bookingByRef, guestByEmail, dbQuery } from "./helpers/db";
import { simulateCheckoutCompleted } from "./helpers/stripe";

// Seeded fixtures (see e2e/fixtures/seed.sql):
//   E2E Single  b...b1 — €80/night, max 1 guest, no surcharge → clean 1-night total
//   E2E Double  b...b2 — €100/night (base 2 guests; no surcharge at ≤2 adults)
const E2E_SINGLE_ID = "e0000000-0000-4000-8000-0000000000b1";
const E2E_DOUBLE_ID = "e0000000-0000-4000-8000-0000000000b2";
const E2E_GUEST_ID = "e0000000-0000-4000-8000-0000000000c1";
const SINGLE_NIGHTLY = 80;
const DOUBLE_NIGHTLY = 100;

// Per-project / per-test distinct dates so a confirmed booking never overlaps
// another's room+dates (submit_booking + processCheckoutSession's C-16 overlap
// guard both reject overlaps). Desktop → Sept, mobile → Oct, offset per test.
function payDayPair(testIndex: number): { checkInDay: number; checkOutDay: number } {
  const base = test.info().project.name === "mobile" ? 14 : 2;
  const checkInDay = base + testIndex * 2;
  return { checkInDay, checkOutDay: checkInDay + 1 };
}

async function pollConfirmed(ref: string, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const booking = await bookingByRef(ref);
    if (booking?.status === "confirmed") return booking;
    if (Date.now() > deadline) {
      throw new Error(
        `Booking ${ref} not confirmed within ${timeoutMs}ms (status=${booking?.status ?? "missing"})`,
      );
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

test.describe("pay-now checkout + webhook confirmation", () => {
  // ─── Webhook-only: ALWAYS runs (no Stripe API key needed) ────────────────────
  // Proves the checkout.session.completed → confirm wiring end-to-end without a
  // real Stripe Checkout Session. We seed a pending booking directly, then POST
  // a signed event whose metadata.booking_ref points at it.
  test("simulated webhook confirms a pending booking", async ({ baseURL }) => {
    // Fully unique ref + non-overlapping dates per project so the two workers
    // (desktop/mobile) never contend on the same row. They use DIFFERENT rooms
    // AND date windows, so even the overlap-exclusion index can't deadlock them.
    const isMobile = test.info().project.name === "mobile";
    const ref = `CS-WH${isMobile ? "M" : "D"}${(Date.now() & 0xfffff)
      .toString(16)
      .toUpperCase()
      .padStart(5, "0")}`;
    const room = isMobile ? E2E_DOUBLE_ID : E2E_SINGLE_ID;
    const total = isMobile ? DOUBLE_NIGHTLY : SINGLE_NIGHTLY;
    const checkIn = isMobile ? "2026-12-20" : "2026-12-01";
    const checkOut = isMobile ? "2026-12-21" : "2026-12-02";

    await dbQuery(
      `insert into bookings (booking_ref, room_id, guest_id, check_in, check_out, total, status)
       values ($1, $2, $3, $4, $5, $6, 'pending')`,
      [ref, room, E2E_GUEST_ID, checkIn, checkOut, total],
    );

    try {
      const status = await simulateCheckoutCompleted(baseURL!, {
        bookingRef: ref,
        amountTotal: total,
      });
      expect(status).toBe(200);

      const booking = await pollConfirmed(ref);
      expect(booking.status).toBe("confirmed");
      // processCheckoutSession sets paid = amount_total/100 for a full payment.
      expect(Number(booking.paid)).toBe(total);
    } finally {
      await dbQuery(
        `delete from payments where booking_id in (select id from bookings where booking_ref = $1)`,
        [ref],
      );
      await dbQuery(`delete from bookings where booking_ref = $1`, [ref]);
    }
  });

  // ─── Full flow: SKIPS unless a real sk_test_ key is present ───────────────────
  // Creating an actual Checkout Session (POST /api/stripe/checkout → Stripe API)
  // needs a real test secret key. CI runs without one, so this test skips there.
  test("full pay-now flow → checkout session created → webhook confirms", async ({ page, baseURL }) => {
    // Skip unless a REAL test key is present. The app/webServer also needs a
    // STRIPE_SECRET_KEY for the webhook route, but it's set to the placeholder
    // "sk_test_dummy" there — guarding only on presence would wrongly un-skip
    // this test (a dummy key can't create a real Checkout Session). Require a
    // real-looking sk_test_ that isn't the placeholder.
    const key = process.env.STRIPE_SECRET_KEY;
    test.skip(
      !key || key === "sk_test_dummy" || !key.startsWith("sk_test_"),
      "Needs a real sk_test_ key to create a Stripe Checkout Session (set STRIPE_SECRET_KEY to a non-dummy test key).",
    );

    const { checkInDay, checkOutDay } = payDayPair(0);
    const email = uniqueEmail("paynow");

    await page.goto(`/book/${E2E_HOTEL}`);
    await completeDatesStep(page, { checkInDay, checkOutDay, adults: 1 });
    await selectRoom(page, "E2E Single");
    await skipExtras(page);
    await fillGuestInfo(page, { name: "E2E PayNow", email, phone: uniquePhone() });

    // payOption defaults to "now"; with no deposit policy the CTA reads "Pay €X".
    // Online payment needs no phone OTP (that's only gated for unpaid options).
    await acceptTerms(page);
    await page.getByRole("button", { name: /^Pay €/ }).click();

    // Stripe Checkout Session was created and the widget redirected to it.
    // We do NOT interact with Stripe's hosted page.
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 20_000 });

    // The booking row was written before the redirect; read the latest for this
    // unique email (the widget created exactly one).
    const guest = await guestByEmail(email);
    expect(guest).toBeTruthy();
    const rows = await dbQuery<{ booking_ref: string; total: string; status: string }>(
      `select booking_ref, total, status from bookings where guest_id = $1 order by created_at desc limit 1`,
      [guest.id],
    );
    const booking = rows[0];
    expect(booking).toBeTruthy();
    expect(Number(booking.total)).toBe(SINGLE_NIGHTLY); // €80 × 1 night

    // Simulate Stripe firing the completion webhook for that session.
    const status = await simulateCheckoutCompleted(baseURL!, {
      bookingRef: booking.booking_ref,
      amountTotal: SINGLE_NIGHTLY,
    });
    expect(status).toBe(200);

    const confirmed = await pollConfirmed(booking.booking_ref);
    expect(confirmed.status).toBe("confirmed");
    expect(Number(confirmed.paid)).toBe(SINGLE_NIGHTLY);
  });
});
