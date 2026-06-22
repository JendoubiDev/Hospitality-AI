import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

/**
 * Generate a short-lived signed URL for a guest document photo.
 * Photos are stored in Supabase Storage — this endpoint ensures
 * only authenticated managers with access to the booking can view them.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireOwner: true }); // C-2: passport/doc images — owner only
    if (auth.error) return auth.error;

    const bookingId = request.nextUrl.searchParams.get("bookingId");
    const type = request.nextUrl.searchParams.get("type"); // "front" or "back"

    if (!bookingId || !type || !["front", "back"].includes(type)) {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Verify the booking belongs to the user's property
    const { data: doc, error } = await supabase
      .from("guest_documents")
      .select(`
        front_photo, back_photo,
        bookings!inner(id, room_id, rooms!inner(property_id, properties!inner(id, settings)))
      `)
      .eq("booking_id", bookingId)
      .single();

    if (error || !doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Check standard owner/collaborator property access across ALL owned
    // properties (multi-property safe). The admin client is needed for
    // Storage signing, so do not rely on RLS here.
    const booking = doc.bookings as unknown as { rooms: { property_id?: string } };
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (!booking?.rooms?.property_id || !ownedIds.includes(booking.rooms.property_id)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const photoUrl = type === "front" ? doc.front_photo : doc.back_photo;
    if (!photoUrl) {
      return NextResponse.json({ error: "No photo found" }, { status: 404 });
    }

    // If it's a Supabase Storage URL, create a signed URL
    if (photoUrl.includes("supabase") && photoUrl.includes("/storage/")) {
      // Extract the path from the full URL
      const match = photoUrl.match(/\/storage\/v1\/object\/public\/(.+)/);
      if (match) {
        const { data: signedData, error: signError } = await supabase.storage
          .from(match[1].split("/")[0])
          .createSignedUrl(match[1].split("/").slice(1).join("/"), 300); // 5 min expiry

        if (!signError && signedData?.signedUrl) {
          return NextResponse.json({ url: signedData.signedUrl });
        }
      }
    }

    // Fallback: return the URL as-is (for non-storage URLs)
    return NextResponse.json({ url: photoUrl });
  } catch (err) {
    console.error("[api/documents/signed-url]", err);
    return NextResponse.json({ error: "Failed to generate URL" }, { status: 500 });
  }
}
