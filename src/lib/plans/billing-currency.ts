import type { PerUnitCurrency } from "@/lib/stripe/plans";

/**
 * Billing currency for a property, from its ISO country code. Mirrors the
 * client geo-pricing rule (src/lib/geo-pricing.ts): Switzerland bills in CHF,
 * everyone else in EUR. Server-side + lowercase for the Stripe API.
 */
export function resolveBillingCurrency(country: string | null | undefined): PerUnitCurrency {
  return (country ?? "").trim().toUpperCase() === "CH" ? "chf" : "eur";
}
