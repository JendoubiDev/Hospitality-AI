import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { testAlloggiatiSubmission } from "@/lib/compliance/alloggiati-api";

/**
 * POST /api/manager/bookings/[id]/compliance-test
 *
 * Calls the Alloggiati WCF `Test` SOAP operation — validates the schedine
 * WITHOUT registering them with the Questura. Returns per-row errors when
 * the data is invalid, or ok:true when the data would be accepted.
 *
 * No writes to compliance_submissions (this is a validation, not a submission).
 *
 * IDOR-safe: verifies the caller owns the booking's property (same pattern
 * as the compliance GET route).
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: bookingId } = await params;

  const admin = createAdminClient();

  // Fetch booking + Alloggiati credentials for IDOR + creds check
  const { data: booking } = await admin
    .from("bookings")
    .select(
      "id, rooms!inner(property_id, properties!inner(alloggiati_ws_user, alloggiati_ws_password, alloggiati_ws_key))",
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
    } | null;
  } | null;
  const propertyId = room?.property_id;

  if (!propertyId) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  // IDOR guard
  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const propertyRaw = room?.properties;
  const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) ?? {};
  const wsUser = property.alloggiati_ws_user;
  const wsPassword = property.alloggiati_ws_password;
  const wsKey = property.alloggiati_ws_key;

  if (!wsUser || !wsPassword || !wsKey) {
    return NextResponse.json(
      { error: "Credenziali Alloggiati non configurate" },
      { status: 400 },
    );
  }

  const result = await testAlloggiatiSubmission(bookingId, wsUser, wsPassword, wsKey, admin);
  return NextResponse.json(result);
}
