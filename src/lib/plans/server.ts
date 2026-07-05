import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProperty } from "@/lib/supabase/get-property-id";
import {
  type Feature,
  type Plan,
  type BillingModel,
  effectivePlanConfig,
  requiredPlan,
  PLAN_LABELS,
} from "./config";

/** Fetches plan + billing_model for a property_id (no auth session required). */
async function getPlanForProperty(
  propertyId: string,
): Promise<{ plan: Plan; billingModel: BillingModel }> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("properties")
    .select("plan, billing_model, settings")
    .eq("id", propertyId)
    .single();
  // The `plan` column is the source of truth (written by Stripe webhook + gift
  // redemption on every change; legacy rows backfilled from settings.plan in
  // migration 107). NOTE: the column is `NOT NULL DEFAULT 'free'` (migration
  // 013), so it is never NULL — the `?? settings.plan` term below NEVER fires
  // and is kept only as a harmless explicit fallback. Do NOT rely on it to
  // "rescue" a paid plan stored only in settings.plan: that was the #331 M-14
  // regression (paid hosts silently read as free). Keep the column populated.
  const plan =
    (data?.plan as Plan | undefined) ??
    ((data?.settings as Record<string, unknown> | null)?.plan as Plan | undefined) ??
    "free";
  const billingModel = ((data?.billing_model as BillingModel | undefined) ?? "legacy");
  return { plan, billingModel };
}

/**
 * Server-side feature gate for the authenticated user's property.
 * Returns a 403 NextResponse if the feature requires a higher plan, or null if access is granted.
 * Returns null (allow) during setup phase — when the user has no property yet.
 */
export async function requireFeature(feature: Feature): Promise<NextResponse | null> {
  try {
    const property = await getProperty();
    // `plan` column is authoritative (see getPlanForProperty). The settings.plan
    // term never fires (column is NOT NULL DEFAULT 'free') — kept as a no-op.
    const plan =
      (property.plan as Plan | undefined) ??
      ((property.settings as Record<string, unknown>)?.plan as Plan | undefined) ??
      "free";
    const billingModel = ((property as { billing_model?: BillingModel }).billing_model) ?? "legacy";
    if (effectivePlanConfig(plan, billingModel).features.includes(feature)) return null;
    const needed = requiredPlan(feature);
    return NextResponse.json(
      {
        error: `This feature requires the ${PLAN_LABELS[needed]} plan.`,
        requiredPlan: needed,
      },
      { status: 403 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    // Allow through during setup (property not created yet)
    if (msg.includes("Property not found")) return null;
    throw err;
  }
}

/**
 * Server-side feature gate for a specific property_id (for token-auth routes like /api/concierge).
 * Returns a 403 NextResponse if the feature requires a higher plan, or null if access is granted.
 */
export async function requireFeatureForProperty(
  propertyId: string,
  feature: Feature
): Promise<NextResponse | null> {
  const { plan, billingModel } = await getPlanForProperty(propertyId);
  if (effectivePlanConfig(plan, billingModel).features.includes(feature)) return null;
  const needed = requiredPlan(feature);
  return NextResponse.json(
    {
      error: `This feature requires the ${PLAN_LABELS[needed]} plan.`,
      requiredPlan: needed,
    },
    { status: 403 }
  );
}

/**
 * Server-side plan limit check for a specific property_id.
 * Returns a 429 NextResponse if the limit is exceeded, or null if OK.
 */
export async function requireLimitForProperty(
  propertyId: string,
  type: "rooms" | "extras" | "bookings_month"
): Promise<NextResponse | null> {
  const { plan, billingModel } = await getPlanForProperty(propertyId);
  const limits = effectivePlanConfig(plan, billingModel).limits;
  const admin = createAdminClient();

  if (type === "rooms") {
    if (limits.maxRooms === Infinity) return null;
    const { count } = await admin
      .from("rooms")
      .select("id", { count: "exact", head: true })
      .eq("property_id", propertyId);
    if ((count ?? 0) >= limits.maxRooms) {
      return NextResponse.json(
        {
          error: `Room limit reached. Your ${PLAN_LABELS[plan]} plan allows up to ${limits.maxRooms} rooms. Upgrade to add more.`,
          limit: limits.maxRooms,
        },
        { status: 429 }
      );
    }
  }

  if (type === "extras") {
    if (limits.maxExtras === Infinity) return null;
    const { count } = await admin
      .from("extras")
      .select("id", { count: "exact", head: true })
      .eq("property_id", propertyId);
    if ((count ?? 0) >= limits.maxExtras) {
      return NextResponse.json(
        {
          error: `Extras limit reached. Your ${PLAN_LABELS[plan]} plan allows up to ${limits.maxExtras} extras. Upgrade to add more.`,
          limit: limits.maxExtras,
        },
        { status: 429 }
      );
    }
  }

  if (type === "bookings_month") {
    if (limits.maxBookingsPerMonth === Infinity) return null;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const endOfMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
      999
    ).toISOString();
    // Collect room_ids for this property, then count bookings in those rooms
    const { data: rooms } = await admin
      .from("rooms")
      .select("id")
      .eq("property_id", propertyId);
    const roomIds = (rooms ?? []).map((r: { id: string }) => r.id);
    if (roomIds.length === 0) return null;
    const { count } = await admin
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .in("room_id", roomIds)
      .gte("created_at", startOfMonth)
      .lte("created_at", endOfMonth);
    if ((count ?? 0) >= limits.maxBookingsPerMonth) {
      return NextResponse.json(
        {
          error: `Monthly booking limit reached. Your ${PLAN_LABELS[plan]} plan allows up to ${limits.maxBookingsPerMonth} bookings per month. Upgrade to accept more bookings.`,
          limit: limits.maxBookingsPerMonth,
        },
        { status: 429 }
      );
    }
  }

  return null;
}

/**
 * Server-side plan limit check for the authenticated user's property.
 * Returns a 429 NextResponse if the limit is exceeded, or null if OK.
 */
export async function requireLimit(
  type: "rooms" | "extras" | "bookings_month"
): Promise<NextResponse | null> {
  const property = await getProperty();
  return requireLimitForProperty(property.id, type);
}
