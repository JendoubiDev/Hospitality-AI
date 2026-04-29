import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  const token = request.nextUrl.searchParams.get("token");
  if (!bookingId) return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`review-info:${ip}`, 20, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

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

  // Mask guest name — first name + initial only
  const firstName = (guest?.name || "Guest").split(" ")[0];

  return NextResponse.json({
    propertyName,
    propertyPhoto,
    guestName: firstName,
    roomName: room?.name || "Room",
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    googleReviewLink,
    alreadyReviewed: !!existingReview,
  });
}
