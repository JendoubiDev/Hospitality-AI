import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { generateBookingGuestToken } from "@/lib/booking-guests/token";
import { sendGuestDocLink } from "@/lib/email/guest-doc-link";

/**
 * POST /api/manager/bookings/[id]/guests/[guestId]/resend
 * Mints a fresh upload token for the guest, persists it (replacing the
 * previous one), and re-sends the email link. Used when:
 *   - the original email got lost or expired
 *   - the guest reports the link doesn't work
 *   - the host wants to nudge a non-responder
 *
 * Minors and rows without a configured email return 400 — there's
 * nothing to send.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; guestId: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id: bookingId, guestId } = await params;

  const admin = createAdminClient();

  // Ownership check (same pattern as the GET above).
  const { data: booking } = await admin
    .from("bookings")
    .select("id, check_in, rooms(property_id, properties(name)), guests!bookings_guest_id_fkey(language)")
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
  const propertyRel = (room as { properties?: { name?: string } | { name?: string }[] } | null)?.properties;
  const property = Array.isArray(propertyRel) ? propertyRel[0] : propertyRel;

  const { data: guest } = await admin
    .from("booking_guests")
    .select("id, full_name, email, is_minor, language")
    .eq("id", guestId)
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }
  if (guest.is_minor) {
    return NextResponse.json({ error: "Minors don't receive upload links" }, { status: 400 });
  }
  if (!guest.email) {
    return NextResponse.json({ error: "Guest has no email on file" }, { status: 400 });
  }

  const { token, expiresAt } = generateBookingGuestToken(guest.id as string);
  const { error: updateErr } = await admin
    .from("booking_guests")
    .update({
      doc_upload_token: token,
      doc_upload_token_expires_at: expiresAt.toISOString(),
    })
    .eq("id", guest.id);
  if (updateErr) {
    console.error("[guest resend] token update failed:", updateErr);
    return NextResponse.json({ error: "Could not refresh token" }, { status: 500 });
  }

  try {
    await sendGuestDocLink({
      guestName: guest.full_name as string,
      guestEmail: guest.email as string,
      token,
      propertyName: property?.name ?? "Property",
      checkIn: booking.check_in as string,
      isBooker: false, // resend is always treated as "additional guest" copy
      // Prefer the companion's own language (#387); fall back to the booker's
      // guest language (same booking → same likely locale), then "en".
      language: (guest.language as string | null)
        ?? ((Array.isArray(booking.guests) ? booking.guests[0] : booking.guests)?.language as string | null | undefined),
    });
  } catch (err) {
    console.error("[guest resend] email send failed:", err);
    return NextResponse.json({ error: "Could not send email" }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
