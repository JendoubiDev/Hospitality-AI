import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SyncDeps } from "./sync-quantity";

/**
 * Admin-backed SyncDeps for syncSubscriptionQuantity. loadPerUnitSub returns
 * the owner's active subscription ONLY if they have a per_unit property, with
 * interval + currency read from the EXISTING sub's price (never defaulted).
 */
export function buildSyncDeps(
  admin: SupabaseClient,
  stripe: Stripe,
  ownerUserId: string,
): SyncDeps {
  const ownedPropertyIds = async (): Promise<string[]> => {
    const { data } = await admin
      .from("properties")
      .select("id")
      .eq("owner_user_id", ownerUserId)
      .is("archived_at", null);
    return ((data ?? []) as { id: string }[]).map((p) => p.id);
  };

  return {
    countProperties: async () => (await ownedPropertyIds()).length || 1,
    countUnits: async () => {
      const ids = await ownedPropertyIds();
      if (ids.length === 0) return 0;
      const { count } = await admin.from("rooms").select("id", { count: "exact", head: true }).in("property_id", ids);
      return count ?? 0;
    },
    loadPerUnitSub: async () => {
      const { data: perUnit } = await admin
        .from("properties")
        .select("settings")
        .eq("owner_user_id", ownerUserId)
        .eq("billing_model", "per_unit")
        .is("archived_at", null)
        .limit(1);
      const row = ((perUnit ?? []) as { settings: Record<string, unknown> | null }[])[0];
      const subId = row?.settings?.stripe_subscription_id as string | undefined;
      if (!subId) return null;
      const sub = await stripe.subscriptions.retrieve(subId);
      const price = sub.items.data[0]?.price;
      const interval = (price?.recurring?.interval === "year" ? "year" : "month") as "month" | "year";
      const currency = (price?.currency === "chf" ? "chf" : "eur") as "eur" | "chf";
      return { subscriptionId: subId, interval, currency };
    },
  };
}
