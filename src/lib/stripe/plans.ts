import type Stripe from "stripe";

/**
 * Source of truth for Bedly's subscription plan pricing on Stripe. Both
 * /api/stripe/subscribe (creating a new subscription) and /api/stripe/portal
 * (switching an existing one) need to resolve the same price IDs. Keeping
 * the table here means we can't drift between the two routes.
 *
 * Annual amounts are the per-year total in cents, not per-month equivalents.
 * The marketing display divides by 12 to render "€49/mese billed annually".
 */
export type StripePlanKey = "pro" | "business";
export type StripeInterval = "month" | "year";

export const STRIPE_PLAN_CATALOG: Record<StripePlanKey, {
  name: string;
  description: string;
  prices: Record<StripeInterval, number>;
}> = {
  pro: {
    name: "Bedly Pro",
    description: "5 rooms, unlimited bookings, AI features, 0% fees",
    prices: { month: 5900, year: 58800 },
  },
  business: {
    name: "Bedly Business",
    description: "10 rooms, multi-property, white-label, priority support",
    prices: { month: 17900, year: 178800 },
  },
};

/**
 * Look up the Stripe Product for a given plan, creating it on the fly if
 * the project hasn't seen this plan before. Idempotent on the
 * `bedly_plan` metadata key so we never end up with two products for the
 * same tier.
 */
export async function findOrCreateProduct(
  stripe: Stripe,
  plan: StripePlanKey,
): Promise<Stripe.Product> {
  const config = STRIPE_PLAN_CATALOG[plan];
  const products = await stripe.products.list({ limit: 100 });
  const existing = products.data.find((p) => p.metadata.bedly_plan === plan);
  if (existing) return existing;
  return stripe.products.create({
    name: config.name,
    description: config.description,
    metadata: { bedly_plan: plan },
  });
}

/**
 * Look up the Stripe Price for {plan, interval}, creating it if missing.
 * Matched by amount + recurring.interval — we never reuse a stale price
 * that doesn't quote our current value.
 */
export async function findOrCreatePrice(
  stripe: Stripe,
  plan: StripePlanKey,
  interval: StripeInterval,
): Promise<Stripe.Price> {
  const product = await findOrCreateProduct(stripe, plan);
  const amount = STRIPE_PLAN_CATALOG[plan].prices[interval];
  const prices = await stripe.prices.list({ product: product.id, active: true, limit: 50 });
  const existing = prices.data.find(
    (p) => p.unit_amount === amount && p.recurring?.interval === interval,
  );
  if (existing) return existing;
  return stripe.prices.create({
    product: product.id,
    unit_amount: amount,
    currency: "eur",
    recurring: { interval },
  });
}
