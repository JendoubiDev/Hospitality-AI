import { describe, it, expect } from "vitest";
import {
  BOOKING_WINDOW_DAYS,
  maxCheckInDate,
  isWithinBookingWindow,
} from "../booking-window";

function isoFromNow(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
}

describe("booking-window", () => {
  it("BOOKING_WINDOW_DAYS is 540 (≈18 months)", () => {
    expect(BOOKING_WINDOW_DAYS).toBe(540);
  });

  it("maxCheckInDate is exactly +540 days from `now`", () => {
    const now = new Date("2026-05-14T12:00:00Z");
    const max = maxCheckInDate(now);
    const diffDays = Math.round(
      (max.getTime() - now.getTime()) / 86_400_000,
    );
    expect(diffDays).toBe(540);
  });

  describe("isWithinBookingWindow", () => {
    it("accepts today", () => {
      expect(isWithinBookingWindow(isoFromNow(0))).toBe(true);
    });

    it("accepts 6 months in future", () => {
      expect(isWithinBookingWindow(isoFromNow(180))).toBe(true);
    });

    it("accepts day 540 (boundary, inclusive)", () => {
      expect(isWithinBookingWindow(isoFromNow(540))).toBe(true);
    });

    it("rejects day 541 (just past the cap)", () => {
      expect(isWithinBookingWindow(isoFromNow(541))).toBe(false);
    });

    it("rejects 24 months ahead (well past cap)", () => {
      expect(isWithinBookingWindow(isoFromNow(730))).toBe(false);
    });

    it("accepts past dates (manual booking entry of historical data)", () => {
      expect(isWithinBookingWindow(isoFromNow(-365))).toBe(true);
    });

    it("rejects malformed input", () => {
      expect(isWithinBookingWindow("not-a-date")).toBe(false);
    });
  });
});
