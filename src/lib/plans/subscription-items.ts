// Pure mapping from a host's size to Stripe subscription line items.
// Stays consistent with computePrice (same REVENUE_MODEL constants); the
// heart of the dormant per-unit billing engine. Price-ID resolution happens
// at the call boundary (findOrCreatePerUnitPrices) — this module is pure.
import { computePrice, type BillingCurrency } from "./revenue-model";

export type PriceKind = "base_first_property" | "additional_property" | "per_unit";

export interface SubscriptionItem {
  priceKind: PriceKind;
  quantity: number;
}

export interface ComposeInput {
  properties: number;
  units: number;
  currency?: BillingCurrency;
}

export interface ComposeResult {
  requiresEnterprise: boolean;
  items: SubscriptionItem[];
  /** Monthly total (whole currency units), from computePrice — for confirm-cost display. */
  monthly: number;
  currency: BillingCurrency;
}

export function composeSubscriptionItems(input: ComposeInput): ComposeResult {
  const price = computePrice(input);
  const properties = Math.max(1, Math.floor(input.properties));
  const units = Math.max(0, Math.floor(input.units));

  if (price.requiresEnterprise) {
    return { requiresEnterprise: true, items: [], monthly: price.monthly, currency: price.currency };
  }

  const items: SubscriptionItem[] = [{ priceKind: "base_first_property", quantity: 1 }];
  if (properties - 1 > 0) {
    items.push({ priceKind: "additional_property", quantity: properties - 1 });
  }
  if (units > 0) {
    items.push({ priceKind: "per_unit", quantity: units });
  }

  return { requiresEnterprise: false, items, monthly: price.monthly, currency: price.currency };
}
