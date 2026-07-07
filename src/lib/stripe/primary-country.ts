import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveBillingCurrency } from "@/lib/plans/billing-currency";
import type { PerUnitCurrency } from "./plans";

export interface OwnerBillingBasis {
  properties: number;
  units: number;
  currency: PerUnitCurrency;
}

/**
 * The owner's size + billing currency for a new per-unit subscription.
 * Currency comes from the PRIMARY property (earliest created). One
 * subscription = one currency; cross-currency multi-property is out of scope.
 */
export async function loadOwnerBillingBasis(
  admin: SupabaseClient,
  ownerUserId: string,
): Promise<OwnerBillingBasis> {
  const { data: props } = await admin
    .from("properties")
    .select("id, country, created_at")
    .eq("owner_user_id", ownerUserId)
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const rows = (props ?? []) as { id: string; country: string | null }[];
  if (rows.length === 0) return { properties: 1, units: 0, currency: "eur" };

  const propertyIds = rows.map((p) => p.id);
  // Count ALL non-archived rooms (no `active` filter) — consistent with the
  // /api/stripe/quote endpoint and the Phase-3 checkout, so the confirm-cost
  // quote and the billed quantity always match. (Active-only billing is a
  // launch-time decision that must change quote + checkout together.)
  const { count } = await admin
    .from("rooms")
    .select("id", { count: "exact", head: true })
    .in("property_id", propertyIds);

  return {
    properties: rows.length,
    units: count ?? 0,
    currency: resolveBillingCurrency(rows[0].country),
  };
}
