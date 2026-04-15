import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendReviewRequest } from "@/lib/email/review-request";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  // Find bookings that checked out yesterday
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, booking_ref, check_in, check_out, guest_id, guests(name, email), rooms(name, property_id)")
    .eq("status", "checked-out")
    .eq("check_out", yesterdayStr);

  if (!bookings || bookings.length === 0) {
    return NextResponse.json({ message: "No checkouts to process", sent: 0 });
  }

  let sent = 0;
  let skipped = 0;

  for (const booking of bookings) {
    // Check if review already exists
    const { data: existingReview } = await supabase
      .from("reviews")
      .select("id")
      .eq("booking_id", booking.id)
      .single();

    if (existingReview) {
      skipped++;
      continue;
    }

    const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
    const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;

    if (!guest?.email) {
      skipped++;
      continue;
    }

    // Get property name
    let propertyName = "Your Property";
    if (room?.property_id) {
      const { data: prop } = await supabase
        .from("properties")
        .select("name")
        .eq("id", room.property_id)
        .single();
      if (prop?.name) propertyName = prop.name;
    }

    try {
      await sendReviewRequest({
        guestName: guest.name || "Guest",
        guestEmail: guest.email,
        bookingId: booking.id,
        propertyName,
        roomName: room?.name || "Room",
        checkIn: booking.check_in,
        checkOut: booking.check_out,
      });
      sent++;
    } catch (err) {
      console.error(`[review-requests] Failed for ${booking.booking_ref}:`, err);
    }
  }

  return NextResponse.json({
    message: `Sent ${sent} review requests, skipped ${skipped}`,
    sent,
    skipped,
  });
}
