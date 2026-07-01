import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

const SIGNED_URL_TTL_SECONDS = 3600;

/**
 * GET /api/manager/bookings/[id]/guests/[guestId]/selfie
 *
 * Returns a signed URL for the guest's selfie video (and any still selfie
 * photo if present) so the host can manually verify the face match. The
 * video lives in the same private `documents` bucket as the docs; the path
 * is stored on the guest row at `extracted_fields.doc_storage_paths.selfieVideo`
 * (written by /api/stay/[bookingId]/save-docs).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; guestId: string }> },
) {
  // A-5 (audit): biometric selfie video/photo is owner-only, matching the
  // passport sibling endpoint. A bare requireAuth() would let a collaborator
  // reach this; requireOwner keeps biometric data restricted to the host.
  const auth = await requireAuth({ requireOwner: true });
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

  const { data: guest } = await admin
    .from("booking_guests")
    .select("id, extracted_fields, document_id")
    .eq("id", guestId)
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  const extracted = guest.extracted_fields as Record<string, unknown> | null;
  const docStoragePaths =
    extracted && typeof extracted === "object" && extracted.doc_storage_paths
      ? (extracted.doc_storage_paths as Record<string, unknown>)
      : null;
  const videoPath =
    docStoragePaths && typeof docStoragePaths.selfieVideo === "string"
      ? (docStoragePaths.selfieVideo as string)
      : null;

  let selfiePhotoPath: string | null = null;
  if (guest.document_id) {
    const { data: doc } = await admin
      .from("guest_documents")
      .select("selfie_photo")
      .eq("id", guest.document_id)
      .maybeSingle();
    selfiePhotoPath = (doc?.selfie_photo as string | null) ?? null;
  }

  if (!videoPath && !selfiePhotoPath) {
    return NextResponse.json(
      { error: "No selfie video or photo found for this guest" },
      { status: 404 },
    );
  }

  let videoUrl: string | null = null;
  if (videoPath) {
    const { data: signed, error } = await admin.storage
      .from("documents")
      .createSignedUrl(videoPath, SIGNED_URL_TTL_SECONDS);
    if (error || !signed?.signedUrl) {
      console.error("[manager guest selfie] video sign error", error);
    } else {
      videoUrl = signed.signedUrl;
    }
  }

  let photoUrl: string | null = null;
  if (selfiePhotoPath) {
    const { data: signed } = await admin.storage
      .from("documents")
      .createSignedUrl(selfiePhotoPath, SIGNED_URL_TTL_SECONDS);
    photoUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json({ videoUrl, photoUrl });
}
