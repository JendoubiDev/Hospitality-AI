// Monthly city-tax (Kurtaxe / tassa di soggiorno) report — pure math.
// Counts person-nights on the nights that fall INSIDE the report month: a stay
// straddling the boundary (e.g. 30 Jun → 2 Jul) contributes only its in-month
// nights to June. Tax is prorated by in-month nights over the booking's total
// nights so a partial month carries a proportional share of the snapshotted
// city_tax_amount. Manual bookings (city_tax_amount IS NULL) are EXCLUDED from
// every sum and counted separately so the host knows the report is partial.
//
// No HTTP / DB here — the API route feeds it plain rows so the math is unit-testable.

import type { BookingCurrency } from "@/lib/currency";

const MS_PER_DAY = 86400000;

export interface CityTaxBookingRow {
  booking_ref: string | null;
  check_in: string; // YYYY-MM-DD
  check_out: string; // YYYY-MM-DD
  adults: number | null;
  children: number | null;
  city_tax_amount: number | null;
  city_tax_collect: string | null;
  currency: BookingCurrency;
}

export interface CityTaxReportLine {
  booking_ref: string;
  check_in: string;
  check_out: string;
  adults: number;
  children: number;
  nights_in_month: number;
  person_nights: number;
  tax_amount: number; // prorated to in-month nights, 2dp
  collect: string;
  currency: BookingCurrency;
}

export interface CityTaxReport {
  month: string; // YYYY-MM
  person_nights: number;
  tax_total_by_currency: Partial<Record<BookingCurrency, number>>;
  bookings_count: number; // taxed bookings included in the sums
  excluded_manual_count: number; // bookings with NULL city_tax_amount
  lines: CityTaxReportLine[];
}

/** Whole nights between two midnight dates (clamped to >= 0). */
function nightsBetween(start: Date, end: Date): number {
  if (end <= start) return 0;
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

/**
 * Build the monthly report from booking rows already scoped + filtered by the
 * caller. `monthStart` is the first instant of the month, `monthEnd` is the
 * first instant of the NEXT month (exclusive upper bound) — matching the SQL
 * overlap filter `check_in < monthEnd AND check_out > monthStart`.
 */
export function buildCityTaxReport(
  rows: CityTaxBookingRow[],
  month: string,
  monthStart: Date,
  monthEnd: Date,
): CityTaxReport {
  const lines: CityTaxReportLine[] = [];
  const taxByCurrency: Partial<Record<BookingCurrency, number>> = {};
  let personNights = 0;
  let bookingsCount = 0;
  let excludedManualCount = 0;

  for (const row of rows) {
    // Manual bookings carry no snapshotted tax — exclude from all sums.
    if (row.city_tax_amount == null) {
      excludedManualCount++;
      continue;
    }

    const checkIn = new Date(`${row.check_in}T00:00:00Z`);
    const checkOut = new Date(`${row.check_out}T00:00:00Z`);

    const totalNights = nightsBetween(checkIn, checkOut);
    // Clamp the stay to the month window.
    const clampStart = checkIn < monthStart ? monthStart : checkIn;
    const clampEnd = checkOut > monthEnd ? monthEnd : checkOut;
    const nightsInMonth = nightsBetween(clampStart, clampEnd);

    if (nightsInMonth <= 0) continue; // no overlap (degenerate / zero-night)

    const adults = Math.max(0, row.adults ?? 0);
    const children = Math.max(0, row.children ?? 0);
    const pn = (adults + children) * nightsInMonth;

    // Prorate the snapshotted tax by in-month share of total nights.
    const proratedTax =
      totalNights > 0
        ? Math.round(((row.city_tax_amount * nightsInMonth) / totalNights) * 100) / 100
        : 0;

    personNights += pn;
    bookingsCount++;
    taxByCurrency[row.currency] = Math.round(((taxByCurrency[row.currency] ?? 0) + proratedTax) * 100) / 100;

    lines.push({
      booking_ref: row.booking_ref ?? "",
      check_in: row.check_in,
      check_out: row.check_out,
      adults,
      children,
      nights_in_month: nightsInMonth,
      person_nights: pn,
      tax_amount: proratedTax,
      collect: row.city_tax_collect ?? "",
      currency: row.currency,
    });
  }

  return {
    month,
    person_nights: personNights,
    tax_total_by_currency: taxByCurrency,
    bookings_count: bookingsCount,
    excluded_manual_count: excludedManualCount,
    lines,
  };
}

/** Parse "YYYY-MM" → UTC [start, end) bounds. Returns null on bad input. */
export function monthBounds(month: string): { start: Date; end: Date } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [yStr, mStr] = month.split("-");
  const year = Number(yStr);
  const m = Number(mStr); // 1-12
  if (m < 1 || m > 12) return null;
  const start = new Date(Date.UTC(year, m - 1, 1));
  const end = new Date(Date.UTC(year, m, 1)); // first day of next month
  return { start, end };
}

function csvCell(value: string | number): string {
  const s = String(value);
  // Quote if it contains comma, quote, or newline (RFC 4180).
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Serialize report lines to CSV (header + rows). */
export function reportToCsv(report: CityTaxReport): string {
  const header = [
    "booking_ref",
    "check_in",
    "check_out",
    "adults",
    "children",
    "nights_in_month",
    "person_nights",
    "tax_amount",
    "collect",
    "currency",
  ];
  const rows = report.lines.map((l) =>
    [
      l.booking_ref,
      l.check_in,
      l.check_out,
      l.adults,
      l.children,
      l.nights_in_month,
      l.person_nights,
      l.tax_amount.toFixed(2),
      l.collect,
      l.currency,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\r\n");
}
