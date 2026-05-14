/**
 * Generic compliance CSV generator.
 *
 * Used for:
 *  - Switzerland: Kurtaxe / Beherbergungsstatistik (cantonal guest register)
 *  - Cape Verde: monthly aggregate guest register (SEF)
 *
 * Format: UTF-8, comma-separated, RFC 4180 quoting, ISO 8601 dates.
 *
 * The Cape Verde export expects a monthly aggregate — pass all bookings for
 * the month as the `bookings` array.  For Switzerland, pass a single booking
 * or an array of bookings for the reporting period.
 *
 * Columns:
 *   booking_ref, check_in, check_out, nights, last_name, first_name,
 *   sex, birth_date, nationality, doc_type, doc_number, residence_country
 */

import type { ComplianceBooking, ComplianceGuest } from "./types";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Wrap value in double quotes, escaping inner quotes per RFC 4180. */
function csvQuote(value: string | number | boolean | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  // Always quote strings to handle commas and special characters.
  return `"${s.replace(/"/g, '""')}"`;
}

function buildRow(bookingRef: string, checkIn: string, checkOut: string, nights: number, guest: ComplianceGuest): string {
  return [
    csvQuote(bookingRef),
    csvQuote(checkIn),
    csvQuote(checkOut),
    csvQuote(nights),
    csvQuote((guest.lastName ?? "").toUpperCase()),
    csvQuote(guest.firstName ?? ""),
    csvQuote(guest.sex ?? ""),
    csvQuote(guest.birthDate ?? ""),
    csvQuote((guest.nationality ?? "").toUpperCase()),
    csvQuote(guest.docType ?? ""),
    csvQuote(guest.docNumber ?? ""),
    csvQuote((guest.residenceCountry ?? "").toUpperCase()),
  ].join(",");
}

// ── Public API ────────────────────────────────────────────────────────────────

const HEADER = [
  "booking_ref",
  "check_in",
  "check_out",
  "nights",
  "last_name",
  "first_name",
  "sex",
  "birth_date",
  "nationality",
  "doc_type",
  "doc_number",
  "residence_country",
].join(",");

/**
 * Generate a UTF-8 CSV from one or more bookings.
 *
 * Each guest in each booking produces one row.  The caller is responsible
 * for filtering bookings to the desired date range (e.g. monthly for Cape
 * Verde).  Returns the CSV string with CRLF line endings per RFC 4180.
 */
export function generateRegisterCsv(bookings: ComplianceBooking[]): string {
  const rows: string[] = [HEADER];

  for (const booking of bookings) {
    for (const guest of booking.guests) {
      rows.push(
        buildRow(
          booking.bookingRef,
          booking.checkIn,
          booking.checkOut,
          booking.nights,
          guest
        )
      );
    }
  }

  // RFC 4180 mandates CRLF; most spreadsheet tools accept it too.
  return rows.join("\r\n") + "\r\n";
}
