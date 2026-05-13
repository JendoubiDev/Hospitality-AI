import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

/**
 * POST /api/manager/bookings/[id]/guests/[guestId]/mark-manual
 * Host captured the document at check-in (paper photocopy, photo with
 * their phone outside the self-service flow, etc.) — marks the guest
 * as manually verified so the manifest is "complete" and the cron
 * stops sending reminders.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; guestId: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id: bookingId, guestId } = await params;

  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms(property_id)")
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

  const { error } = await admin
    .from("booking_guests")
    .update({
      ai_verification_status: "manual_uploaded",
      consent_given_at: new Date().toISOString(),
    })
    .eq("id", guestId)
    .eq("booking_id", bookingId);

  if (error) {
    console.error("[guest mark-manual]", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
