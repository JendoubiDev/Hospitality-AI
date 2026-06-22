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

/**
 * Seasonal rate override (migration 082). Applies inside [start_date, end_date]
 * inclusive. When `recurring_yearly` is true, the match ignores the year and
 * compares (month, day) — supports cross-year ranges (Dec 22 → Jan 6).
 *
 * Resolution rule when multiple periods cover the same night: the NARROWER
 * range wins (smaller end - start span). "Natale 22 dic – 6 gen" beats
 * "Bassa stagione nov – mar".
 *
 * A matching period is ATOMIC: room.weekend_price is NOT applied on top.
 * The period defines its own weekend rate via period.weekend_price (NULL =
 * nightly_price every night of the period).
 */
export interface RatePeriod {
  id?: string;
  name?: string;       // optional; used by UI + AI suggestions, not the calculator
  start_date: string;  // YYYY-MM-DD
  end_date: string;    // YYYY-MM-DD inclusive
  nightly_price: number;
  weekend_price?: number | null;
  recurring_yearly?: boolean;
}

export interface RoomPricing {
  /** Flat per-night base price. ALWAYS the starting point. */
  price: number;
  /** Optional per-night price for weekend_days. NULL = use price. */
  weekend_price?: number | null;
  /** 0=Sunday ... 6=Saturday. Default Fri+Sat. */
  weekend_days?: number[] | null;
  /** Seasonal overrides (migration 082). Empty/undefined = legacy behaviour. */
  rate_periods?: RatePeriod[] | null;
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
  weekday_nights: number;
  weekend_nights: number;
  weekday_total: number;
  weekend_total: number;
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
  nights: number,
  opts: { checkIn?: string; checkOut?: string; timezone?: string } = {}
): BookingPriceBreakdown {
  const nightly = computeNightlyBase(room, nights, opts);
  const base = nightly.total;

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
    weekday_nights: nightly.weekdayNights,
    weekend_nights: nightly.weekendNights,
    weekday_total: nightly.weekdayTotal,
    weekend_total: nightly.weekendTotal,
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
  nights: number,
  opts: { checkIn?: string; checkOut?: string; timezone?: string } = {}
): number {
  return calculateRoomTotal(room, party, nights, opts).total;
}

function computeNightlyBase(
  room: RoomPricing,
  nights: number,
  opts: { checkIn?: string; checkOut?: string; timezone?: string }
) {
  const weekendDays = room.weekend_days ?? [5, 6];
  const periods = room.rate_periods ?? [];
  const hasWeekendRate = room.weekend_price != null && weekendDays.length > 0;
  const hasPeriods = periods.length > 0;

  // Fast path: no seasonal periods and no weekend differentiation. Flat
  // price × nights — same shape as the legacy formula.
  if (!hasPeriods && !hasWeekendRate) {
    return {
      total: room.price * nights,
      weekdayNights: nights,
      weekendNights: 0,
      weekdayTotal: room.price * nights,
      weekendTotal: 0,
    };
  }

  // We don't know per-night dates without check-in/check-out. Fall back
  // to flat × nights (legacy callers without dates get legacy behaviour).
  if (!opts.checkIn || !opts.checkOut) {
    return {
      total: room.price * nights,
      weekdayNights: nights,
      weekendNights: 0,
      weekdayTotal: room.price * nights,
      weekendTotal: 0,
    };
  }

  let weekdayNights = 0;
  let weekendNights = 0;
  let weekdayTotal = 0;
  let weekendTotal = 0;
  const timezone = opts.timezone || "Europe/Rome";

  for (const date of eachDate(opts.checkIn, opts.checkOut)) {
    const dow = dayOfWeek(date, timezone);
    const isWeekend = weekendDays.includes(dow);
    const rate = resolveNightlyRate(room, date, periods, isWeekend);
    if (isWeekend) {
      weekendNights++;
      weekendTotal += rate;
    } else {
      weekdayNights++;
      weekdayTotal += rate;
    }
  }

  return {
    total: roundMoney(weekdayTotal + weekendTotal),
    weekdayNights,
    weekendNights,
    weekdayTotal: roundMoney(weekdayTotal),
    weekendTotal: roundMoney(weekendTotal),
  };
}

/**
 * Resolve the nightly rate for a single date. Walks the seasonal periods
 * first (narrower range wins), then falls back to room.weekend_price /
 * room.price (legacy). Inside a winning period weekend_price is used when
 * available and the night is a weekend day per room.weekend_days.
 */
export function resolveNightlyRate(
  room: RoomPricing,
  date: Date,
  periods: RatePeriod[],
  isWeekend: boolean,
): number {
  // YYYY-MM-DD in UTC — same encoding eachDate() emits.
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();

  let winner: RatePeriod | null = null;
  let winnerSpan = Number.POSITIVE_INFINITY;
  for (const p of periods) {
    if (!periodCovers(p, y, m, d)) continue;
    const span = periodSpanDays(p);
    if (span < winnerSpan) {
      winner = p;
      winnerSpan = span;
    }
  }

  if (winner) {
    return isWeekend && winner.weekend_price != null
      ? winner.weekend_price
      : winner.nightly_price;
  }

  return isWeekend && room.weekend_price != null
    ? room.weekend_price
    : room.price;
}

function periodCovers(p: RatePeriod, y: number, m: number, d: number): boolean {
  const [sy, sm, sd] = p.start_date.split("-").map(Number);
  const [ey, em, ed] = p.end_date.split("-").map(Number);

  if (!p.recurring_yearly) {
    const cur = Date.UTC(y, m - 1, d);
    return cur >= Date.UTC(sy, sm - 1, sd) && cur <= Date.UTC(ey, em - 1, ed);
  }

  // Recurring: compare (month, day) only. Cross-year ranges (start > end
  // in month/day order, e.g. Dec 22 → Jan 6) match dates >= start OR <= end.
  const cur = m * 100 + d;
  const start = sm * 100 + sd;
  const end = em * 100 + ed;
  return start <= end ? cur >= start && cur <= end : cur >= start || cur <= end;
}

function periodSpanDays(p: RatePeriod): number {
  const [sy, sm, sd] = p.start_date.split("-").map(Number);
  const [ey, em, ed] = p.end_date.split("-").map(Number);
  // For recurring periods we compute span in calendar days the same way —
  // a Dec 22 → Jan 6 entry has span ~15 even if start_date.year < end_date.year
  // is not enforced. Hosts setting recurring cross-year typically use the
  // same year on both sides; the diff is correct either way as long as the
  // entry was created with start <= end (enforced by CHECK constraint).
  return Math.max(
    0,
    (Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000,
  );
}

function* eachDate(checkIn: string, checkOut: string) {
  const [startY, startM, startD] = checkIn.split("-").map(Number);
  const [endY, endM, endD] = checkOut.split("-").map(Number);
  const end = Date.UTC(endY, endM - 1, endD);
  for (let cur = Date.UTC(startY, startM - 1, startD); cur < end; cur += 86_400_000) {
    yield new Date(cur);
  }
}

function dayOfWeek(date: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
  }).format(date);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts);
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
