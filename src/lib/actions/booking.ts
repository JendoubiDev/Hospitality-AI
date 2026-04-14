"use server";

import { findOrCreateGuest } from "@/lib/data/guests";
import { createBooking } from "@/lib/data/bookings";
import { sendBookingConfirmation } from "@/lib/email/booking-confirmation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProperty } from "@/lib/supabase/get-property-id";

export async function submitBooking(data: {
  room_id: string;
  check_in: string;
  check_out: string;
  guest: { name: string; email: string; phone: string };
  extras: Array<{ id: string; name: string; price: number }>;
  total: number;
  payMethod: string;
  group_ref?: string;
}) {
  // H-12: Wrap the entire flow in try/catch so a booking creation failure
  // after a guest upsert is logged and returns a proper error response
  // rather than throwing an unhandled rejection.
  let guest: Awaited<ReturnType<typeof findOrCreateGuest>>;
  let property: Awaited<ReturnType<typeof getProperty>>;

  try {
    [guest, property] = await Promise.all([
      findOrCreateGuest(data.guest),
      getProperty(),
    ]);
  } catch (err) {
    console.error("[submitBooking] Failed to resolve guest or property:", err);
    throw new Error("Unable to process guest information. Please try again.");
  }

  let booking: Awaited<ReturnType<typeof createBooking>>;
  try {
    booking = await createBooking({
      room_id: data.room_id,
      guest_id: guest.id,
      check_in: data.check_in,
      check_out: data.check_out,
      total: data.total,
      paid: data.total,
      extras: data.extras,
      channel: "direct",
      group_ref: data.group_ref,
    });
  } catch (err) {
    console.error("[submitBooking] Booking creation failed after guest upsert:", {
      guest_id: guest.id,
      room_id: data.room_id,
      check_in: data.check_in,
      check_out: data.check_out,
      error: err,
    });
    throw new Error("Unable to create booking. The room may no longer be available.");
  }

  // Fetch room details for email
  const supabase = createAdminClient();
  const { data: room } = await supabase
    .from("rooms")
    .select("name, emoji")
    .eq("id", data.room_id)
    .single();

  const nights = Math.round(
    (new Date(data.check_out).getTime() - new Date(data.check_in).getTime()) / 86400000
  );

  // Send confirmation email (awaited to ensure delivery, but never blocks booking)
  try {
    await sendBookingConfirmation({
      guestName: data.guest.name,
      guestEmail: data.guest.email,
      bookingRef: booking.booking_ref,
      bookingId: booking.id,
      roomName: room?.name || "Room",
      roomEmoji: room?.emoji || "🏠",
      checkIn: data.check_in,
      checkOut: data.check_out,
      nights,
      total: data.total,
      extras: data.extras,
      propertyName: property.name,
      propertyAddress: property.address,
    });
  } catch {
    // Email failure should not block booking
  }

  return { bookingRef: booking.booking_ref, bookingId: booking.id };
}
