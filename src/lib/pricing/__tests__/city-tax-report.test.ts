import { describe, it, expect } from "vitest";
import {
  buildCityTaxReport,
  monthBounds,
  reportToCsv,
  type CityTaxBookingRow,
} from "../city-tax-report";

// June 2026: [2026-06-01, 2026-07-01)
const JUNE = monthBounds("2026-06")!;

function row(over: Partial<CityTaxBookingRow>): CityTaxBookingRow {
  return {
    booking_ref: "REF",
    check_in: "2026-06-10",
    check_out: "2026-06-13",
    adults: 2,
    children: 0,
    city_tax_amount: 25.8,
    city_tax_collect: "online",
    currency: "EUR",
    ...over,
  };
}

describe("monthBounds", () => {
  it("parses YYYY-MM into UTC [start, next-month-start)", () => {
    const b = monthBounds("2026-06")!;
    expect(b.start.toISOString()).toBe("2026-06-01T00:00:00.000Z");
    expect(b.end.toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });
  it("rejects bad input", () => {
    expect(monthBounds("2026-6")).toBeNull();
    expect(monthBounds("2026-13")).toBeNull();
    expect(monthBounds("06-2026")).toBeNull();
    expect(monthBounds("")).toBeNull();
  });
});

describe("buildCityTaxReport", () => {
  it("booking fully inside the month", () => {
    // 10 → 13 Jun = 3 nights, 2 adults → 6 person-nights, full tax 25.80.
    const r = buildCityTaxReport([row({})], "2026-06", JUNE.start, JUNE.end);
    expect(r.person_nights).toBe(6);
    expect(r.tax_total_by_currency).toEqual({ EUR: 25.8 });
    expect(r.bookings_count).toBe(1);
    expect(r.excluded_manual_count).toBe(0);
    expect(r.lines[0].nights_in_month).toBe(3);
  });

  it("straddling month start (28 May → 2 Jun counts 1 in-June night)", () => {
    // total 5 nights, 1 in June. tax 100 × 1/5 = 20.
    const r = buildCityTaxReport(
      [row({ check_in: "2026-05-28", check_out: "2026-06-02", adults: 2, city_tax_amount: 100 })],
      "2026-06",
      JUNE.start,
      JUNE.end,
    );
    expect(r.lines[0].nights_in_month).toBe(1);
    expect(r.person_nights).toBe(2); // 2 adults × 1 night
    expect(r.tax_total_by_currency).toEqual({ EUR: 20 });
  });

  it("straddling month end (30 Jun → 2 Jul counts 1 in-June night)", () => {
    // total 2 nights, 1 in June. tax 40 × 1/2 = 20.
    const r = buildCityTaxReport(
      [row({ check_in: "2026-06-30", check_out: "2026-07-02", adults: 3, children: 1, city_tax_amount: 40 })],
      "2026-06",
      JUNE.start,
      JUNE.end,
    );
    expect(r.lines[0].nights_in_month).toBe(1);
    expect(r.person_nights).toBe(4); // (3+1) × 1
    expect(r.tax_total_by_currency).toEqual({ EUR: 20 });
  });

  it("spanning the whole month (25 May → 5 Jul → all 30 June nights)", () => {
    // total 41 nights, 30 in June. tax 410 × 30/41 = 300.
    const r = buildCityTaxReport(
      [row({ check_in: "2026-05-25", check_out: "2026-07-05", adults: 1, children: 0, city_tax_amount: 410 })],
      "2026-06",
      JUNE.start,
      JUNE.end,
    );
    expect(r.lines[0].nights_in_month).toBe(30);
    expect(r.person_nights).toBe(30);
    expect(r.tax_total_by_currency).toEqual({ EUR: 300 });
  });

  it("zero-night degenerate booking (check_in == check_out) is dropped", () => {
    const r = buildCityTaxReport(
      [row({ check_in: "2026-06-10", check_out: "2026-06-10" })],
      "2026-06",
      JUNE.start,
      JUNE.end,
    );
    expect(r.person_nights).toBe(0);
    expect(r.bookings_count).toBe(0);
    expect(r.lines).toHaveLength(0);
  });

  it("NULL tax bookings are excluded from sums but counted", () => {
    const r = buildCityTaxReport(
      [
        row({ booking_ref: "TAXED" }),
        row({ booking_ref: "MANUAL", city_tax_amount: null }),
      ],
      "2026-06",
      JUNE.start,
      JUNE.end,
    );
    expect(r.bookings_count).toBe(1);
    expect(r.excluded_manual_count).toBe(1);
    expect(r.person_nights).toBe(6); // only the taxed booking
    expect(r.lines.map((l) => l.booking_ref)).toEqual(["TAXED"]);
  });

  it("buckets totals per currency, never summing across", () => {
    const r = buildCityTaxReport(
      [
        row({ currency: "EUR", city_tax_amount: 10 }),
        row({ currency: "CHF", city_tax_amount: 20 }),
      ],
      "2026-06",
      JUNE.start,
      JUNE.end,
    );
    expect(r.tax_total_by_currency).toEqual({ EUR: 10, CHF: 20 });
    expect(r.person_nights).toBe(12); // 6 + 6, currency-agnostic
  });
});

describe("reportToCsv", () => {
  it("emits header + rows with 2dp tax", () => {
    const r = buildCityTaxReport([row({})], "2026-06", JUNE.start, JUNE.end);
    const csv = reportToCsv(r);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "booking_ref,check_in,check_out,adults,children,nights_in_month,person_nights,tax_amount,collect,currency",
    );
    expect(lines[1]).toBe("REF,2026-06-10,2026-06-13,2,0,3,6,25.80,online,EUR");
  });

  it("quotes cells containing commas", () => {
    const r = buildCityTaxReport([row({ booking_ref: "A,B" })], "2026-06", JUNE.start, JUNE.end);
    const csv = reportToCsv(r);
    expect(csv.split("\r\n")[1].startsWith('"A,B"')).toBe(true);
  });
});
