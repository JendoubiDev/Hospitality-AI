export type Currency = "EUR" | "CHF";

export function getCurrency(): Currency {
  if (typeof document === "undefined") return "EUR";
  const match = document.cookie.match(/(?:^|; )country=([^;]*)/);
  const country = match?.[1] || "unknown";
  return country === "CH" ? "CHF" : "EUR";
}

export function formatPrice(amount: number, currency: Currency = "EUR"): string {
  if (currency === "CHF") {
    return `CHF ${amount}`;
  }
  return `€${amount}`;
}
