import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadComplianceBooking } from "@/lib/compliance/booking-data";
import { buildMeldescheinModel, generateMeldescheinPdf } from "@/lib/pdf/meldeschein";

/**
 * GET /api/manager/bookings/[id]/meldeschein-export
 *
 * Swiss guest-registration form (Meldeschein) as a pre-filled PDF.
 * Assisted export only — there is no cantonal API; the host downloads and
 * submits per their commune/canton rules.
 *
 * Mirrors ros1000-export's auth/ownership pattern exactly; reuses the
 * authority-agnostic loadComplianceBooking.
 *
 * IDOR-safe: verifies the caller owns the booking's property before
 * generating (same pattern as ros1000-export).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await params;

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id, properties!inner(country, settings))")
    .eq("id", id)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const roomRaw = (booking as { rooms: unknown }).rooms;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as {
    property_id: string;
    properties?: { country?: string | null; settings?: Record<string, unknown> | null } | null;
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

  const compBooking = await loadComplianceBooking(id, admin);

  if (compBooking.guests.length === 0) {
    return NextResponse.json(
      { error: "No complete guest records" },
      { status: 422 },
    );
  }

  const canton =
    typeof room?.properties?.settings?.canton === "string"
      ? (room.properties.settings.canton as string)
      : "";

  const pdf = await generateMeldescheinPdf(buildMeldescheinModel(compBooking, { canton }));

  return new NextResponse(pdf as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="meldeschein-${compBooking.bookingRef}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
