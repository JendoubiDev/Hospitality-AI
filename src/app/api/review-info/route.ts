import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  if (!bookingId) return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });

  const supabase = createAdminClient();

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, booking_ref, check_in, check_out, guests(name), rooms(name, property_id, photos)")
    .eq("id", bookingId)
    .single();

  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;

  // Check if already reviewed
  const { data: existingReview } = await supabase
    .from("reviews")
    .select("id")
    .eq("booking_id", bookingId)
    .single();

  // Get property info
  let propertyName = "Property";
  let propertyPhoto: string | null = null;
  let googleReviewLink: string | null = null;

  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("name, photos, settings")
      .eq("id", room.property_id)
      .single();

    if (prop) {
      propertyName = prop.name || propertyName;
      propertyPhoto = (prop.photos as string[])?.[0] || null;
      const settings = (prop.settings || {}) as Record<string, unknown>;
      googleReviewLink = (settings.google_review_link as string) || null;
    }
  }

  return NextResponse.json({
    propertyName,
    propertyPhoto,
    guestName: guest?.name || "Guest",
    roomName: room?.name || "Room",
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    googleReviewLink,
    alreadyReviewed: !!existingReview,
  });
}
