"use server";

import { findOrCreateGuest } from "@/lib/data/guests";
import { createBooking } from "@/lib/data/bookings";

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
  const guest = await findOrCreateGuest(data.guest);

  const booking = await createBooking({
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

  return { bookingRef: booking.booking_ref, bookingId: booking.id };
}
