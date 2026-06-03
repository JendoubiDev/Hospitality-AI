import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { generateGuideToken } from "@/lib/guide-token";

/**
 * GET /api/manager/bookings/[id]/booker-link
 *
 * Returns a freshly-signed stay-portal magic link for the booker so the
 * host can forward it via WhatsApp / email / copy-paste. Used by manual
 * bookings (host on the phone with a guest, or in-person without a
 * device handy for the guest) to dispatch self check-in.
 *
 * The booker's magic link goes to /stay/[id]/check-in (the wizard). The
 * generated guide token works for the whole stay portal — the booker can
 * use it again later to view info/access code/dashboard.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id: bookingId } = await params;

  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select("id, check_in, check_out, rooms(property_id)")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propertyId = (room as { property_id?: string } | null)?.property_id;
  if (!propertyId) {
    return NextResponse.json({ error: "Booking has no property" }, { status: 404 });
  }
  const allowed = await getOwnedPropertyIds(auth.user.id);
  if (!allowed.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: propertyRow } = await admin
    .from("properties")
    .select("name")
    .eq("id", propertyId)
    .maybeSingle();
  const propertyName = (propertyRow?.name as string | undefined) ?? null;

  const token = generateGuideToken(bookingId);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://bedly.io";
  const wizardUrl = `${origin}/stay/${bookingId}/check-in?token=${encodeURIComponent(token)}`;
  const portalUrl = `${origin}/stay/${bookingId}?token=${encodeURIComponent(token)}`;

  return NextResponse.json({ wizardUrl, portalUrl, propertyName, checkIn: booking.check_in, checkOut: booking.check_out });
}
