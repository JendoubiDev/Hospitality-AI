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

/** Symbol/prefix for inline use (e.g. CountUp prefix). CHF includes a trailing space. */
export function currencySymbol(currency: BookingCurrency): string {
  return currency === "CHF" ? "CHF " : "€";
}

export function formatMoney(
  amount: number,
  currency: BookingCurrency = "EUR",
  opts?: { decimals?: 0 | 2 },
): string {
  if (currency === "CHF") {
    const n = new Intl.NumberFormat("de-CH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return `CHF ${n}`;
  }
  const forced = opts?.decimals;
  const n = new Intl.NumberFormat("en", {
    minimumFractionDigits: forced ?? (Number.isInteger(amount) ? 0 : 2),
    maximumFractionDigits: 2,
  }).format(amount);
  return `€${n}`;
}
