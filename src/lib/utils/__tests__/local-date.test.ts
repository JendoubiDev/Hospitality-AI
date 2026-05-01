import { describe, it, expect } from "vitest";
import { localISODate } from "../local-date";

describe("localISODate", () => {
  // The bug being prevented: a Date constructed at midnight LOCAL time
  // becomes 22:00 UTC the previous day in Europe/Rome (UTC+1) or 23:00
  // UTC in Europe/London. Using .toISOString().split("T")[0] then returns
  // yesterday's date string. localISODate must return the local day.
  it("returns the local calendar day for a midnight-local Date", () => {
    // 6 May 2026, 00:00 local
    const d = new Date(2026, 4, 6, 0, 0, 0);
    expect(localISODate(d)).toBe("2026-05-06");
  });

  it("returns the local calendar day for a midday Date", () => {
    const d = new Date(2026, 4, 6, 12, 30, 45);
    expect(localISODate(d)).toBe("2026-05-06");
  });

  it("zero-pads single-digit months and days", () => {
    expect(localISODate(new Date(2026, 0, 1, 0, 0, 0))).toBe("2026-01-01");
    expect(localISODate(new Date(2026, 8, 9, 0, 0, 0))).toBe("2026-09-09");
  });

  it("handles year boundaries", () => {
    expect(localISODate(new Date(2025, 11, 31, 23, 59, 59))).toBe("2025-12-31");
    expect(localISODate(new Date(2026, 0, 1, 0, 0, 1))).toBe("2026-01-01");
  });

  // Regression check against the original .toISOString() approach. We can't
  // override the system timezone from inside vitest, so this is more of a
  // behavioural illustration: when the Date is at local-midnight, the UTC
  // string would normally subtract whatever the negative-of-getTimezoneOffset
  // is. We just assert that localISODate matches getDate/getMonth/getYear.
  it("matches getFullYear/getMonth/getDate exactly (regardless of TZ)", () => {
    const samples = [
      new Date(2026, 4, 6, 0, 0, 0),
      new Date(2026, 4, 6, 23, 59, 59),
      new Date(2026, 11, 31),
      new Date(),
    ];
    for (const d of samples) {
      const expected = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      expect(localISODate(d)).toBe(expected);
    }
  });
});
