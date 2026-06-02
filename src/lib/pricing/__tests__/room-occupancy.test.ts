import { describe, it, expect } from "vitest";
import { buildOccupancySummary, type BookingInterval } from "../room-occupancy";

// Fixed reference date for deterministic tests.
// REF = August 2025 → month index 7 (0-based).
// buildOccupancySummary iterates: i from (lookback-1) down to 0:
//   lookback=1 → months[0] = August 2025 (month 8)
//   lookback=2 → months[0]=July 2025, months[1]=August 2025
//   lookback=3 → months[0]=June, [1]=July, [2]=August 2025
const REF_DATE = new Date("2025-08-15T12:00:00Z");

describe("buildOccupancySummary", () => {
  it("returns correct month count for zero bookings", () => {
    const result = buildOccupancySummary([], 3, REF_DATE);
    expect(result.months).toHaveLength(3);
    expect(result.months[0].occupancyPct).toBe(0);
    expect(result.avgOccupancyPct).toBe(0);
    expect(result.peakMonth).not.toBeNull();
  });

  it("calculates occupancy correctly for a single booking", () => {
    // lookback=1 from Aug 2025 → August 2025 is the only month.
    const bookings: BookingInterval[] = [
      { checkIn: "2025-08-01", checkOut: "2025-08-08", totalPaid: 700 },
    ];
    const result = buildOccupancySummary(bookings, 1, REF_DATE);
    // August has 31 days; booking covers 7 nights → 7/31 ≈ 22.6%
    const expected = (7 / 31) * 100;
    expect(result.months[0].occupancyPct).toBeCloseTo(expected, 0);
  });

  it("calculates average nightly rate", () => {
    const bookings: BookingInterval[] = [
      { checkIn: "2025-08-01", checkOut: "2025-08-08", totalPaid: 700 },
    ];
    const result = buildOccupancySummary(bookings, 1, REF_DATE);
    // 700 total / 7 nights = 100/night
    expect(result.months[0].avgNightlyRate).toBeCloseTo(100, 0);
  });

  it("identifies peak and low months across multiple months", () => {
    // lookback=2 from Aug 2025 → months[0]=July 2025, months[1]=August 2025
    const highBooking: BookingInterval = { checkIn: "2025-07-01", checkOut: "2025-07-31", totalPaid: 3000 };
    const lowBooking: BookingInterval = { checkIn: "2025-08-01", checkOut: "2025-08-03", totalPaid: 200 };
    const result = buildOccupancySummary([highBooking, lowBooking], 2, REF_DATE);
    expect(result.peakMonth?.month).toBe(7); // July has higher occupancy
    expect(result.lowMonth?.month).toBe(8);  // August has lower occupancy (only 2 nights)
  });

  it("caps occupancy at 100%", () => {
    // Two overlapping bookings in August shouldn't exceed 100%
    const b1: BookingInterval = { checkIn: "2025-08-01", checkOut: "2025-08-31", totalPaid: 1000 };
    const b2: BookingInterval = { checkIn: "2025-08-15", checkOut: "2025-08-20", totalPaid: 500 };
    const result = buildOccupancySummary([b1, b2], 1, REF_DATE);
    expect(result.months[0].occupancyPct).toBeLessThanOrEqual(100);
  });
});
