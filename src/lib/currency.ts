// Per-property booking-money formatting (EUR for IT/EU properties, CHF for Swiss).
// NOT for Bedly subscription pricing — that stays in src/lib/geo-pricing.ts.
//
// EUR intentionally keeps the app's historical compact rendering ("€435") so the
// existing IT/EU surface doesn't visually change; CHF follows the Swiss
// convention "CHF 1'250.00" (de-CH grouping, always 2 decimals).

export type BookingCurrency = "EUR" | "CHF";

/** Coerce any stored value ("chf", "CHF", null, settings leftovers) to a BookingCurrency. */
export function normalizeCurrency(input: unknown): BookingCurrency {
  return typeof input === "string" && input.toUpperCase() === "CHF" ? "CHF" : "EUR";
}

/**
 * Symbol/prefix for inline use (e.g. CountUp prefix). CHF includes a trailing
 * space because "CHF" is a letter prefix ("CHF 1250"), while "€" is a glyph
 * that reads fine attached ("€1250").
 */
export function currencySymbol(currency: BookingCurrency): string {
  return currency === "CHF" ? "CHF " : "€";
}

// Module-level cached formatters — Intl.NumberFormat construction is expensive
// and formatMoney runs in list rendering (bookings tables, calendars).
const FMT_CHF = new Intl.NumberFormat("de-CH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const FMT_EUR_INT = new Intl.NumberFormat("en", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const FMT_EUR_DEC = new Intl.NumberFormat("en", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(
  amount: number,
  currency: BookingCurrency = "EUR",
  opts?: { decimals?: 2 },
): string {
  // Never let NaN/Infinity reach a guest email or the manager UI.
  if (!Number.isFinite(amount)) return currency === "CHF" ? "CHF —" : "€—";
  // Negative amounts (refund deltas) intentionally render as "€-50" / "CHF -50.00":
  // callers that need a leading minus (e.g. "-€50") prepend it themselves.
  if (currency === "CHF") return `CHF ${FMT_CHF.format(amount)}`;
  const fmt =
    opts?.decimals === 2 || !Number.isInteger(amount) ? FMT_EUR_DEC : FMT_EUR_INT;
  return `€${fmt.format(amount)}`;
}
