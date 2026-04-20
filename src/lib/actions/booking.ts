"use server";

import { findOrCreateGuest } from "@/lib/data/guests";
import { createBooking } from "@/lib/data/bookings";
import { sendBookingConfirmation } from "@/lib/email/booking-confirmation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProperty } from "@/lib/supabase/get-property-id";
import { generateAgreementPdf } from "@/lib/agreements/generate-pdf";
import { DEFAULT_TEMPLATES } from "@/lib/agreements/templates";
import { readPolicy } from "@/lib/cancellation-policy";

export async function submitBooking(data: {
  room_id: string;
  check_in: string;
  check_out: string;
  guest: { name: string; email: string; phone: string; marketingConsent?: boolean };
  extras: Array<{ id: string; name: string; price: number }>;
  total: number;
  payMethod: string;
  group_ref?: string;
}) {
  const [guest, property] = await Promise.all([
    findOrCreateGuest(data.guest),
    getProperty(),
  ]);

  const policySnapshot = readPolicy(property.settings as Record<string, unknown>);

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
    cancellation_policy_snapshot: policySnapshot,
  });

  // Fetch room details for email
  const supabase = createAdminClient();
  const { data: room } = await supabase
    .from("rooms")
    .select("name, emoji")
    .eq("id", data.room_id)
    .single();

  // Send confirmation email (non-blocking)
  const nights = Math.round(
    (new Date(data.check_out).getTime() - new Date(data.check_in).getTime()) / 86400000
  );

  // Generate rental agreement PDF
  let agreementPdf: Buffer | undefined;
  try {
    const template = DEFAULT_TEMPLATES[("en" as string)] || DEFAULT_TEMPLATES.en;
    agreementPdf = await generateAgreementPdf({
      propertyName: property.name,
      propertyAddress: property.address,
      guestName: data.guest.name,
      guestEmail: data.guest.email,
      roomName: room?.name || "Room",
      checkIn: data.check_in,
      checkOut: data.check_out,
      nights,
      total: data.total,
      bookingRef: booking.booking_ref,
      agreementText: template,
    });
  } catch {
    // PDF failure should not block booking
  }

  // Send confirmation email with agreement PDF attached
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
      agreementPdf,
    });
  } catch {
    // Email failure should not block booking
  }

  return { bookingRef: booking.booking_ref, bookingId: booking.id };
}
