import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendReviewRequest } from "@/lib/email/review-request";
import { requireCronAuth } from "@/lib/cron-auth";
import { runInBatches } from "@/lib/utils/batch";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const supabase = createAdminClient();

  // Find bookings that checked out yesterday
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, booking_ref, check_in, check_out, guest_id, guests(name, email, language), rooms(name, property_id)")
    .eq("status", "checked-out")
    .eq("check_out", yesterdayStr);

  if (!bookings || bookings.length === 0) {
    return NextResponse.json({ message: "No checkouts to process", sent: 0 });
  }

  // Batch-fetch already-reviewed bookings + property names in parallel —
  // avoids N+1 queries (one per booking) in the loop below.
  const bookingIds = bookings.map((b) => b.id);
  const propertyIds = [
    ...new Set(
      bookings
        .map((b) => (Array.isArray(b.rooms) ? b.rooms[0] : b.rooms)?.property_id)
        .filter(Boolean) as string[]
    ),
  ];

  const [{ data: existingReviews }, { data: properties }] = await Promise.all([
    supabase.from("reviews").select("booking_id").in("booking_id", bookingIds),
    supabase.from("properties").select("id, name").in("id", propertyIds),
  ]);

  const reviewedSet = new Set(existingReviews?.map((r) => r.booking_id) ?? []);
  const propertyMap = Object.fromEntries(properties?.map((p) => [p.id, p.name]) ?? []);

  // D-13 (audit): build the eligible send jobs, then fan out in bounded batches
  // (was a one-by-one await loop that approached the 60s ceiling at ~150/day).
  const jobs: Array<{ bookingRef: string; args: Parameters<typeof sendReviewRequest>[0] }> = [];
  for (const booking of bookings) {
    if (reviewedSet.has(booking.id)) continue;
    const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
    const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
    if (!guest?.email) continue;
    const propertyName = (room?.property_id && propertyMap[room.property_id]) || "Your Property";
    jobs.push({
      bookingRef: booking.booking_ref,
      args: {
        guestName: guest.name || "Guest",
        guestEmail: guest.email,
        bookingId: booking.id,
        propertyName,
        roomName: room?.name || "Room",
        checkIn: booking.check_in,
        checkOut: booking.check_out,
        language: guest.language,
      },
    });
  }

  const skipped = bookings.length - jobs.length;
  const results = await runInBatches(jobs, (job) => sendReviewRequest(job.args), 10);
  let sent = 0;
  results.forEach((r, i) => {
    if (r.status === "fulfilled") sent++;
    else console.error(`[review-requests] Failed for ${jobs[i].bookingRef}:`, r.reason);
  });

  return NextResponse.json({
    message: `Sent ${sent} review requests, skipped ${skipped}`,
    sent,
    skipped,
  });
}
