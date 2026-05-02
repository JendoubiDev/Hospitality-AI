/**
 * Tiered per-occupancy pricing calculator (Model C, migration 048).
 *
 * Single source of truth for booking totals — used by:
 *   • /api/stripe/checkout (server-side recompute, never trust client)
 *   • lib/actions/booking.ts (submitBooking validation)
 *   • /api/bookings/manual (manager auto-fill)
 *   • Widget ReviewStep (display breakdown to guest)
 *
 * Three pricing layers, each independent and opt-in via the room
 * settings. When all are NULL the formula degrades to the legacy
 * `price × nights` (existing rooms keep working).
 *
 * Layer 1: base price for first N adults (rooms.base_guests).
 * Layer 2: extra-adult surcharge (rooms.extra_adult_fee × nights × extra_adults).
 * Layer 3: child fee + free-under-age threshold (rooms.child_fee × nights × paying_children).
 */

export interface RoomPricing {
  /** Flat per-night base price. ALWAYS the starting point. */
  price: number;
  /** Adults included in the base price (default 2 when null). */
  base_guests?: number | null;
  /** Surcharge per adult above base_guests, per night. NULL = no surcharge. */
  extra_adult_fee?: number | null;
  /** Per-night fee per paying child. NULL = children always free. */
  child_fee?: number | null;
  /** Children below this age are free regardless of child_fee. NULL = no threshold. */
  child_free_under_age?: number | null;
}

export interface BookingPartySize {
  adults: number;
  children: number;
  /** How many of the children are below room.child_free_under_age. */
  children_under_age_count?: number;
}

export interface BookingPriceBreakdown {
  /** rooms.price × nights */
  base: number;
  /** Number of adults charged the extra-adult fee. */
  extra_adults: number;
  /** Total extra-adult surcharge over the whole stay. */
  extra_adults_total: number;
  /** Children charged child_fee. */
  paying_children: number;
  /** Total child-fee surcharge over the whole stay. */
  paying_children_total: number;
  /** Children NOT charged because they're below child_free_under_age. */
  free_children: number;
  /** Sum of base + extras. The number actually billed (excluding Extras). */
  total: number;
}

/**
 * Compute the room-side total for a booking. Returns a structured
 * breakdown so callers can display each line item to the guest.
 *
 * Extras (breakfast, parking, pet fee, …) are NOT included here — they
 * stack on top of this total in the existing /api/stripe/checkout flow.
 */
export function calculateRoomTotal(
  room: RoomPricing,
  party: BookingPartySize,
  nights: number
): BookingPriceBreakdown {
  const base = room.price * nights;

  // base_guests defaults to "include everyone" when null — i.e. no
  // surcharge can ever fire — preserving the legacy flat-rate behaviour
  // for unedited rooms. When the host opts in (sets base_guests +
  // extra_adult_fee), the surcharge applies above that threshold.
  const baseGuests = room.base_guests ?? Number.POSITIVE_INFINITY;
  const extraAdults = Math.max(0, (party.adults ?? 0) - baseGuests);
  const extraAdultFee = room.extra_adult_fee ?? 0;
  const extra_adults_total = extraAdults * extraAdultFee * nights;

  // Children: clamp the "free" count to the actual children count so
  // a tampered or stale value can't go negative or larger. When the
  // host hasn't set a child_fee (NULL), every child is free regardless
  // of the under-age threshold — the breakdown reflects that with
  // free_children = totalChildren and paying_children = 0.
  const totalChildren = Math.max(0, party.children ?? 0);
  const childFee = room.child_fee ?? 0;
  const ageFreeChildren = Math.max(
    0,
    Math.min(totalChildren, party.children_under_age_count ?? 0)
  );
  const wouldPayChildren = totalChildren - ageFreeChildren;
  // If child_fee is unset/zero, the host effectively offers all children
  // for free. Surface that in the breakdown so the UI shows "X children
  // free" instead of "X paying children at €0".
  const childFeeIsZero = !childFee || childFee <= 0;
  const payingChildren = childFeeIsZero ? 0 : wouldPayChildren;
  const freeChildren = totalChildren - payingChildren;
  const paying_children_total = payingChildren * childFee * nights;

  const total = base + extra_adults_total + paying_children_total;

  return {
    base,
    extra_adults: extraAdults,
    extra_adults_total,
    paying_children: payingChildren,
    paying_children_total,
    free_children: freeChildren,
    total: Math.round(total * 100) / 100, // 2dp safety against FP drift
  };
}

/**
 * Convenience: just the total amount, when the caller doesn't need the
 * breakdown. Used by server validation paths that compare against the
 * client-supplied total.
 */
export function calculateRoomTotalAmount(
  room: RoomPricing,
  party: BookingPartySize,
  nights: number
): number {
  return calculateRoomTotal(room, party, nights).total;
}
