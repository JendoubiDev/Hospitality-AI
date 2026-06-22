import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { requiredProviders } from "@/lib/checkin/compliance-gate";

/**
 * GET /api/manager/bookings/[id]/compliance
 *
 * Returns all compliance_submissions rows for a booking so the host
 * can see, per authority, whether data reached the authority and the
 * protocol number (submission_ref).
 *
 * IDOR-safe: verifies the caller owns the booking's property before
 * returning any data (same pattern as release-access and send-receipt).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: bookingId } = await params;

  const admin = createAdminClient();

  // Fetch booking to get property_id (IDOR check) + property credentials for pending computation
  const { data: booking } = await admin
    .from("bookings")
    .select(
      "id, city_tax_amount, city_tax_collect, rooms!inner(property_id, properties!inner(alloggiati_ws_user, alloggiati_ws_password, alloggiati_ws_key, compliance_mode, ros1000_ws_user, ros1000_ws_password, ros1000_structure_code, country, currency, settings))",
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const roomRaw = (booking as { rooms: unknown }).rooms;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as {
    property_id: string;
    properties?: {
      alloggiati_ws_user?: string | null;
      alloggiati_ws_password?: string | null;
      alloggiati_ws_key?: string | null;
      compliance_mode?: string | null;
      ros1000_ws_user?: string | null;
      ros1000_ws_password?: string | null;
      ros1000_structure_code?: string | null;
      country?: string | null;
      currency?: string | null;
      settings?: Record<string, unknown> | null;
    } | null;
  } | null;
  const propertyId = room?.property_id;

  if (!propertyId) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data } = await admin
    .from("compliance_submissions")
    .select("authority, success, submission_ref, error_message, created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false });

  const submissions = data ?? [];

  // Compute whether compliance is still pending (any required authority has no success row)
  const propertyRaw = room?.properties;
  const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) ?? {};
  const required = requiredProviders(property);
  const successfulAuthorities = new Set(
    submissions.filter((s) => s.success).map((s) => s.authority),
  );
  const pending = required.some((p) => !successfulAuthorities.has(p));

  const bookingRaw = booking as unknown as {
    city_tax_amount?: number | null;
    city_tax_collect?: string | null;
  };

  return NextResponse.json({
    submissions,
    pending,
    compliance_mode: property.compliance_mode ?? "manual",
    country: property.country ?? null,
    canton: typeof property.settings?.canton === "string" ? property.settings.canton : null,
    currency: property.currency ?? "EUR",
    city_tax_amount: bookingRaw.city_tax_amount ?? null,
    city_tax_collect: bookingRaw.city_tax_collect ?? null,
  });
}
