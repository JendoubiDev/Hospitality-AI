// Revenue model — base + per-unit pricing.
//
// Spec:   docs/superpowers/specs/2026-07-01-revenue-model-design.md
// Notion: "Bedly — Revenue Model: Base + Per-Unit Pricing (2026-07)"
//
// This is the PURE pricing logic — an additive foundation (Option A). It is NOT
// yet wired to Stripe/billing or to plan/feature resolution; the existing flat
// PLAN_PRICES/PLAN_LIMITS in config.ts are untouched. Later phases (quantity-
// based Stripe subscription, interactive pricing page, grandfathering) build on
// top of this.
//
// Model: a single self-service paid plan ("Bedly Pro") priced by size:
//   base(first property) + €10 × (extra properties) + €8 × units.
// Above 5 properties OR 30 units the self-service plan no longer applies →
// Enterprise (contact-us). CHF and EUR use the SAME numbers (geo-labelled).

export type BillingCurrency = "EUR" | "CHF";

export const REVENUE_MODEL = {
  /** €/mo — base for the first property. */
  baseFirstProperty: 19,
  /** €/mo — each property beyond the first (land-and-expand discount vs the base). */
  additionalProperty: 10,
  /** €/mo — per room/unit (a room and an apartment cost the same). */
  perUnit: 8,
  /** Self-service ceiling — above this it's Enterprise (custom). */
  enterpriseMaxProperties: 5,
  enterpriseMaxUnits: 30,
  /** Annual billing: pay this many months, get 12 (~17% off). */
  annualMonthsCharged: 10,
} as const;

export interface PriceInput {
  /** Number of distinct properties (clamped to >= 1). */
  properties: number;
  /** Total rooms/units across all properties (clamped to >= 0). */
  units: number;
  currency?: BillingCurrency;
}

export interface PriceResult {
  /** Monthly total in `currency` (whole currency units). */
  monthly: number;
  /** Annual total — 12 months billed as `annualMonthsCharged`. */
  annual: number;
  currency: BillingCurrency;
  /** True when the setup exceeds the self-service ceiling → Enterprise (custom). */
  requiresEnterprise: boolean;
  breakdown: {
    base: number;
    additionalProperties: number;
    unitsTotal: number;
  };
}

/**
 * Compute the Bedly Pro price for a given size.
 *
 * Worked examples (from the spec):
 *   1 property,  3 units  → €43   (19 + 3×8)
 *   1 property,  8 units  → €83   (19 + 8×8)
 *   1 property, 15 units  → €139  (19 + 15×8)
 *   2 properties, 10 units → €109 (19 + 10 + 10×8) — NB the doc table's "€111" is an arithmetic typo
 *   3 properties, 30 units → €279 (19 + 20 + 30×8), still self-service (at the ceiling, not above)
 */
export function computePrice(input: PriceInput): PriceResult {
  const currency: BillingCurrency = input.currency ?? "EUR";
  const properties = Math.max(1, Math.floor(input.properties));
  const units = Math.max(0, Math.floor(input.units));

  const base = REVENUE_MODEL.baseFirstProperty;
  const additionalProperties = REVENUE_MODEL.additionalProperty * (properties - 1);
  const unitsTotal = REVENUE_MODEL.perUnit * units;
  const monthly = base + additionalProperties + unitsTotal;

  const requiresEnterprise =
    properties > REVENUE_MODEL.enterpriseMaxProperties ||
    units > REVENUE_MODEL.enterpriseMaxUnits;

  return {
    monthly,
    annual: monthly * REVENUE_MODEL.annualMonthsCharged,
    currency,
    requiresEnterprise,
    breakdown: { base, additionalProperties, unitsTotal },
  };
}

/** True when a size is beyond the self-service Pro ceiling (Enterprise territory). */
export function isEnterpriseScale(properties: number, units: number): boolean {
  return (
    Math.floor(properties) > REVENUE_MODEL.enterpriseMaxProperties ||
    Math.floor(units) > REVENUE_MODEL.enterpriseMaxUnits
  );
}
