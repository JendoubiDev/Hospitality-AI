import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { computePrice } from "@/lib/plans/revenue-model";
import { loadOwnerBillingBasis } from "@/lib/stripe/primary-country";

export async function GET() {
  const auth = await requireAuth({});
  if (auth.error) return auth.error;
  const admin = createAdminClient();
  // Reuse the checkout's basis so the quoted price + CURRENCY match exactly
  // what will be billed (properties, units, and geo-derived eur/chf from the
  // primary property). `basis.currency` is lowercase "eur"/"chf".
  const basis = await loadOwnerBillingBasis(admin, auth.user.id);
  const current = computePrice({ properties: basis.properties, units: basis.units });
  const withOneMore = computePrice({ properties: basis.properties, units: basis.units + 1 });
  return NextResponse.json({
    properties: basis.properties,
    units: basis.units,
    monthly: current.monthly,
    nextUnitMonthly: withOneMore.monthly,
    requiresEnterprise: withOneMore.requiresEnterprise,
    currency: basis.currency,
  });
}
