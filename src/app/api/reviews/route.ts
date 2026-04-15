import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";
import { z } from "zod";

const submitSchema = z.object({
  bookingId: z.string().uuid(),
  rating: z.number().min(1).max(5),
  comment: z.string().max(2000).optional(),
});

// POST — guest submits a review
export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { bookingId, rating, comment } = parsed.data;
  const supabase = createAdminClient();

  // Get booking + guest info
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, booking_ref, guest_id, rooms(property_id)")
    .eq("id", bookingId)
    .single();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Check for existing review
  const { data: existing } = await supabase
    .from("reviews")
    .select("id")
    .eq("booking_id", bookingId)
    .single();

  if (existing) {
    return NextResponse.json({ error: "Review already submitted" }, { status: 409 });
  }

  // Insert review
  const { data: review, error } = await supabase
    .from("reviews")
    .insert({
      booking_id: bookingId,
      guest_id: booking.guest_id,
      rating,
      comment: comment || null,
      source: "bedly",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Get guest name for notification
  const { data: guest } = await supabase
    .from("guests")
    .select("name")
    .eq("id", booking.guest_id)
    .single();

  const stars = "\u2b50".repeat(rating);
  notifySlack(
    `New review: ${stars} from ${guest?.name || "Guest"} (${booking.booking_ref})${comment ? `: "${comment.slice(0, 100)}"` : ""}`,
    "booking"
  );

  return NextResponse.json({
    success: true,
    reviewId: review.id,
    rating,
    shouldPromptGoogle: rating >= 4,
  });
}

// GET — fetch review for a booking
export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("reviews")
    .select("*")
    .eq("booking_id", bookingId)
    .single();

  if (!data) {
    return NextResponse.json({ error: "No review" }, { status: 404 });
  }

  return NextResponse.json(data);
}
