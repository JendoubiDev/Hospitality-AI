/**
 * Hard cap on how far in advance a guest can book. Picked to absorb
 * normal long-lead use cases (corporate retreats, weddings, anniversary
 * trips) while preventing pathological cases that break everything
 * downstream:
 *
 *   - Stripe payment authorizations expire well before this — a charge
 *     captured today won't reliably go through 24 months later, so we'd
 *     end up with confirmed bookings that have no money behind them.
 *   - Pricing drifts: a booking at 2026 rates that arrives in 2028 is
 *     almost always loss-making for the host.
 *   - Property mutations (rooms renamed, sold, host quits the platform)
 *     compound the further out we go.
 *   - Alloggiati/SIBA expect the manifest submission to be timely
 *     relative to check-in — far-future bookings shift compliance work
 *     out of sight.
 *
 * 540 days (≈ 18 months) sits inside Stripe Connect's longest practical
 * authorization window for direct charges and matches the upper end of
 * what Airbnb and Booking.com permit per host. Per-property override
 * (`properties.max_booking_window_days`, migration 075) lets the host
 * tighten this further — e.g. a small B&B that only commits 6 months
 * out sets it to 180. Hosts can never widen past 540.
 */
export const BOOKING_WINDOW_DAYS = 540;

/**
 * Effective cap for a property — the smaller of the global ceiling and
 * the property's own override. Returns the global ceiling when no
 * override is supplied.
 */
export function effectiveBookingWindowDays(propertyMax?: number | null): number {
  if (propertyMax == null || propertyMax < 1) return BOOKING_WINDOW_DAYS;
  return Math.min(propertyMax, BOOKING_WINDOW_DAYS);
}

/** Latest `check_in` date a guest can pick from "now", honouring the
 *  property's per-property cap when supplied. */
export function maxCheckInDate(
  now: Date = new Date(),
  propertyMax?: number | null,
): Date {
  const max = new Date(now);
  max.setDate(max.getDate() + effectiveBookingWindowDays(propertyMax));
  return max;
}

/**
 * Upper-bound-only check: is `check_in` within the future-window cap?
 * Past dates pass (useful for `manualBookingSchema`, where hosts record
 * historical bookings). When `propertyMax` is supplied, the tighter
 * per-property cap applies; otherwise falls back to the global ceiling.
 */
export function isWithinBookingWindow(
  checkInISO: string,
  propertyMax?: number | null,
): boolean {
  const checkIn = new Date(checkInISO + "T00:00:00Z");
  if (Number.isNaN(checkIn.getTime())) return false;
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);
  const diffDays = Math.floor((checkIn.getTime() - now.getTime()) / 86_400_000);
  return diffDays <= effectiveBookingWindowDays(propertyMax);
}
