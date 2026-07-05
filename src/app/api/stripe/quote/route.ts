import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { computePrice } from "@/lib/plans/revenue-model";

export async function GET() {
  const auth = await requireAuth({});
  if (auth.error) return auth.error;
  const admin = createAdminClient();
  const { data: props } = await admin
    .from("properties")
    .select("id")
    .eq("owner_user_id", auth.user.id)
    .is("archived_at", null);
  const propertyIds = (props ?? []).map((p: { id: string }) => p.id);
  const properties = Math.max(1, propertyIds.length);
  let units = 0;
  if (propertyIds.length > 0) {
    const { count } = await admin
      .from("rooms")
      .select("id", { count: "exact", head: true })
      .in("property_id", propertyIds);
    units = count ?? 0;
  }
  const current = computePrice({ properties, units });
  const withOneMore = computePrice({ properties, units: units + 1 });
  return NextResponse.json({
    properties,
    units,
    monthly: current.monthly,
    nextUnitMonthly: withOneMore.monthly,
    requiresEnterprise: withOneMore.requiresEnterprise,
    currency: current.currency,
  });
}
