import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour

/**
 * GET /api/manager/bookings/[id]/guests/[guestId]/doc
 *
 * Returns a short-lived signed URL for the guest's uploaded document images
 * (front + optionally back) stored in the private `documents` bucket.
 * Only the property owner can fetch these — they are not accessible to guests
 * via this endpoint (guests have their own token-gated upload page).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; guestId: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id: bookingId, guestId } = await params;

  const admin = createAdminClient();

  // Ownership check — confirm booking belongs to a property this host controls.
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

  // Fetch the guest and their linked document record.
  const { data: guest } = await admin
    .from("booking_guests")
    .select("id, document_id, ai_verification_status")
    .eq("id", guestId)
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  if (!guest.document_id) {
    return NextResponse.json({ error: "No document uploaded for this guest" }, { status: 404 });
  }

  const { data: doc } = await admin
    .from("guest_documents")
    .select("front_photo, back_photo")
    .eq("id", guest.document_id)
    .maybeSingle();

  if (!doc?.front_photo) {
    return NextResponse.json({ error: "Document record has no photo" }, { status: 404 });
  }

  // Generate signed URLs for front (required) and back (optional).
  const { data: frontSigned, error: frontErr } = await admin.storage
    .from("documents")
    .createSignedUrl(doc.front_photo, SIGNED_URL_TTL_SECONDS);

  if (frontErr || !frontSigned?.signedUrl) {
    console.error("[manager guest doc]", frontErr);
    return NextResponse.json({ error: "Could not generate document URL" }, { status: 500 });
  }

  let backSignedUrl: string | null = null;
  if (doc.back_photo) {
    const { data: backSigned } = await admin.storage
      .from("documents")
      .createSignedUrl(doc.back_photo, SIGNED_URL_TTL_SECONDS);
    backSignedUrl = backSigned?.signedUrl ?? null;
  }

  return NextResponse.json({
    frontUrl: frontSigned.signedUrl,
    backUrl: backSignedUrl,
    status: guest.ai_verification_status,
  });
}
