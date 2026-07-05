import type Stripe from "stripe";
import { composeSubscriptionItems } from "@/lib/plans/subscription-items";
import { findOrCreatePerUnitPrices, type PerUnitPriceKind } from "./plans";

// Dependency seam so the function is unit-testable without the DB. In
// production, the caller passes real implementations backed by the admin client.
export interface SyncDeps {
  countProperties: () => Promise<number>;
  countUnits: () => Promise<number>;
  /**
   * Returns the owner's active per_unit subscription, or null (→ no-op).
   * `interval` and `currency` MUST be derived from the EXISTING subscription's
   * price (never hardcoded/defaulted): defaulting them would swap an annual or
   * CHF subscriber onto the monthly-EUR catalog price on the next sync —
   * silently converting their billing and defeating price_locked_until
   * grandfathering.
   */
  loadPerUnitSub: () => Promise<{
    subscriptionId: string;
    interval: "month" | "year";
    currency: "eur" | "chf";
  } | null>;
}

export async function syncSubscriptionQuantity(
  ownerUserId: string,
  stripe: Stripe,
  deps: SyncDeps,
): Promise<{ synced: boolean }> {
  const sub = await deps.loadPerUnitSub();
  if (!sub) return { synced: false };

  const [properties, units] = await Promise.all([deps.countProperties(), deps.countUnits()]);
  const composed = composeSubscriptionItems({ properties, units });
  if (composed.requiresEnterprise) {
    // Crossed the self-service ceiling mid-life — do not silently reprice.
    // A launch-phase flow handles the Enterprise upsell.
    return { synced: false };
  }

  const prices = await findOrCreatePerUnitPrices(stripe, {
    interval: sub.interval,
    currency: sub.currency,
  });
  const priceIdByKind: Record<PerUnitPriceKind, string> = {
    base_first_property: prices.base_first_property.id,
    additional_property: prices.additional_property.id,
    per_unit: prices.per_unit.id,
  };

  const full = await stripe.subscriptions.retrieve(sub.subscriptionId);
  const existingByKind = new Map<string, string>(); // kind → subscription_item.id
  for (const item of full.items.data) {
    const kind = (item.price.metadata as Record<string, string>)?.bedly_price_kind;
    if (kind) existingByKind.set(kind, item.id);
  }

  const desired = new Map(composed.items.map((i) => [i.priceKind, i.quantity]));
  const updateItems: Stripe.SubscriptionUpdateParams.Item[] = [];

  // Update or add each desired kind.
  for (const [kind, quantity] of desired) {
    const existingId = existingByKind.get(kind);
    if (existingId) updateItems.push({ id: existingId, quantity });
    else updateItems.push({ price: priceIdByKind[kind as PerUnitPriceKind], quantity });
  }
  // Remove kinds no longer desired (e.g. dropped back to a single property).
  for (const [kind, itemId] of existingByKind) {
    if (!desired.has(kind as PerUnitPriceKind)) updateItems.push({ id: itemId, deleted: true });
  }

  await stripe.subscriptions.update(sub.subscriptionId, {
    items: updateItems,
    proration_behavior: "create_prorations",
  });

  return { synced: true };
}
