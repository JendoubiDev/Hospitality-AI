import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Host action: clear a guest's prior submission so a fresh upload link
 * routes them through the wizard again. Triggered when AI verification
 * fails or when the host wants the guest to re-upload a better photo.
 *
 * Companion path (has doc_upload_token): clear document_id, face_*,
 * liveness_*, submitted_by, consent_given_at, ai_verification_status.
 * The same doc_upload_token can be reused (no re-rotation needed —
 * the page guard reads from submitted_by, not the token itself).
 *
 * Booker path (no doc_upload_token, identifies by submitted_by='self'
 * + null token): same row reset + also clear bookings.precheckin_completed_at
 * so the wizard's already-completed screen unblocks.
 *
 * Rate-limited to 5/minute per booking to prevent accidental loops.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; guestId: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: bookingId, guestId } = await params;

  const rl = await rateLimit(`reset-resubmit:${bookingId}`, 5, 60_000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const admin = createAdminClient();

  // Ownership: confirm the booking belongs to a property the host owns.
  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id)")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propertyId = (room as { property_id?: string } | null)?.property_id;
  if (!propertyId) {
    return NextResponse.json({ error: "Property missing" }, { status: 404 });
  }
  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Fetch the guest row to detect booker vs companion.
  const { data: guest } = await admin
    .from("booking_guests")
    .select("id, doc_upload_token")
    .eq("id", guestId)
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  // Reset submission state on the guest row.
  const { error: guestErr } = await admin
    .from("booking_guests")
    .update({
      document_id: null,
      submitted_by: null,
      face_verified: null,
      face_verified_at: null,
      face_verified_by: null,
      face_match_score: null,
      liveness_score: null,
      liveness_verdict: null,
      consent_given_at: null,
      ai_verification_status: "pending",
    })
    .eq("id", guestId);
  if (guestErr) {
    return NextResponse.json({ error: "Failed to reset guest" }, { status: 500 });
  }

  // Booker path: also clear precheckin_completed_at on the booking so the
  // wizard's already-completed screen unblocks the next visit.
  const isBooker = !guest.doc_upload_token;
  if (isBooker) {
    await admin
      .from("bookings")
      .update({ precheckin_completed_at: null })
      .eq("id", bookingId);
  }

  return NextResponse.json({ ok: true, isBooker });
}
