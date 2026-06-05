import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadComplianceBooking } from "@/lib/compliance/booking-data";
import { generateAlloggiatiTxt } from "@/lib/compliance/alloggiati";

/**
 * GET /api/manager/bookings/[id]/ros1000-export
 *
 * Generates an Alloggiati Web fixed-width .txt file (ROS 1000 tracciato)
 * for manual download and upload to the Alloggiati Web portal.
 *
 * Returns the file as a text/plain attachment. The caller can upload it
 * directly to the Alloggiati Web client without any transformation.
 *
 * IDOR-safe: verifies the caller owns the booking's property before
 * generating (same pattern as compliance-test route).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await params;

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id)")
    .eq("id", id)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const roomRaw = (booking as { rooms: unknown }).rooms;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as { property_id: string } | null;
  const propertyId = room?.property_id;

  if (!propertyId) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  // IDOR guard
  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const compBooking = await loadComplianceBooking(id, admin);
  const { content, errors } = generateAlloggiatiTxt(compBooking);

  if (content.length === 0) {
    return NextResponse.json(
      { error: "No complete guest records", validation: errors },
      { status: 422 },
    );
  }

  // ?label=alloggiati → same tracciato, Alloggiati-labelled filename (manual compliance mode)
  const label = new URL(request.url).searchParams.get("label") === "alloggiati" ? "alloggiati" : "ross1000";

  return new NextResponse(content as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${label}-${compBooking.bookingRef}.txt"`,
    },
  });
}
