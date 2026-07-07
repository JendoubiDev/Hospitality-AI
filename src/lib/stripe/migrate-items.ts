import type Stripe from "stripe";

/** Replaces a subscription's current items with the per-unit line items. */
export function buildMigrationItems(
  existingItems: { id: string }[],
  perUnitLineItems: { price: string; quantity: number }[],
): Stripe.SubscriptionUpdateParams.Item[] {
  return [
    ...existingItems.map((it) => ({ id: it.id, deleted: true as const })),
    ...perUnitLineItems.map((li) => ({ price: li.price, quantity: li.quantity })),
  ];
}
