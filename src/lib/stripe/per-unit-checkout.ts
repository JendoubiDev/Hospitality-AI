import type Stripe from "stripe";
import { composeSubscriptionItems } from "@/lib/plans/subscription-items";
import { findOrCreatePerUnitPrices, type PerUnitCurrency, type StripeInterval } from "./plans";

export interface BuildInput {
  properties: number;
  units: number;
  interval: StripeInterval;
  currency: PerUnitCurrency;
}

export interface BuildResult {
  requiresEnterprise: boolean;
  lineItems: { price: string; quantity: number }[];
  monthly: number;
}

/** Resolves composeSubscriptionItems into concrete Stripe price IDs. */
export async function buildPerUnitLineItems(
  stripe: Stripe,
  input: BuildInput,
): Promise<BuildResult> {
  const composed = composeSubscriptionItems({
    properties: input.properties,
    units: input.units,
    currency: input.currency === "chf" ? "CHF" : "EUR",
  });
  if (composed.requiresEnterprise) {
    return { requiresEnterprise: true, lineItems: [], monthly: composed.monthly };
  }
  const prices = await findOrCreatePerUnitPrices(stripe, {
    interval: input.interval,
    currency: input.currency,
  });
  const lineItems = composed.items.map((it) => ({
    price: prices[it.priceKind].id,
    quantity: it.quantity,
  }));
  return { requiresEnterprise: false, lineItems, monthly: composed.monthly };
}
