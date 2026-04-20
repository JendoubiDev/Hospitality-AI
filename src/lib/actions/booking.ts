"use server";

import { findOrCreateGuest } from "@/lib/data/guests";
import { createBooking } from "@/lib/data/bookings";
import { sendBookingConfirmation } from "@/lib/email/booking-confirmation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProperty } from "@/lib/supabase/get-property-id";
import { generateAgreementPdf } from "@/lib/agreements/generate-pdf";
import { DEFAULT_TEMPLATES } from "@/lib/agreements/templates";
import { readPolicy } from "@/lib/cancellation-policy";
import { readPaymentPolicy, calculateSplit } from "@/lib/payment-policy";
import { calcExtraPrice } from "@/lib/pricing/extras";
import { nightsBetween } from "@/lib/utils/nights";
import { createEmailVerification } from "@/lib/email-verification";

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

  // Snapshot the property's cancellation + payment policies onto the booking so
  // future policy changes don't retroactively alter this guest's terms.
  const cancellationSnapshot = readPolicy(property.settings as Record<string, unknown>);
  const paymentPolicy = readPaymentPolicy(property.settings as Record<string, unknown>);

  // Server-side price recalculation — never trust client-supplied total
  const supabaseAdmin = createAdminClient();
  const { data: room } = await supabaseAdmin
    .from("rooms")
    .select("price")
    .eq("id", data.room_id)
    .single();

  const nights = nightsBetween(data.check_in, data.check_out);
  const roomTotal = (room?.price || 0) * nights;

  let extrasTotal = 0;
  if (data.extras.length > 0) {
    const extraIds = data.extras.map((e) => e.id);
    const { data: dbExtras } = await supabaseAdmin
      .from("extras")
      .select("id, price, unit")
      .in("id", extraIds);
    extrasTotal = (dbExtras || []).reduce(
      (sum, e) => sum + calcExtraPrice({ price: e.price || 0, unit: e.unit }, nights),
      0
    );
  }

  const serverTotal = roomTotal + extrasTotal;

  // Compute deposit/balance split based on the property's payment policy.
  const split = calculateSplit(paymentPolicy, serverTotal, data.check_in);

  let booking: Awaited<ReturnType<typeof createBooking>>;
  try {
    booking = await createBooking({
      room_id: data.room_id,
      guest_id: guest.id,
      check_in: data.check_in,
      check_out: data.check_out,
      total: serverTotal,
      paid: 0,
      extras: data.extras,
      channel: "direct",
      group_ref: data.group_ref,
      cancellation_policy_snapshot: cancellationSnapshot,
      payment_policy_snapshot: paymentPolicy,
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

  // Pre-create the payment schedule rows. Both start in 'scheduled' status;
  // the deposit row gets updated to 'completed' by the Stripe webhook,
  // and the balance row is processed by the daily charge-balances cron.
  if (split.has_balance) {
    await supabaseAdmin.from("payments").insert([
      {
        booking_id: booking.id,
        amount: split.deposit_amount,
        kind: "deposit",
        status: "scheduled",
        method: data.payMethod,
      },
      {
        booking_id: booking.id,
        amount: split.balance_amount,
        kind: "balance",
        status: "scheduled",
        method: data.payMethod,
        due_at: split.balance_due_at?.toISOString(),
      },
    ]);
  } else {
    await supabaseAdmin.from("payments").insert({
      booking_id: booking.id,
      amount: split.deposit_amount,
      kind: "full",
      status: "scheduled",
      method: data.payMethod,
    });
  }

  // Fetch room details for email (reuse supabaseAdmin from above)
  const { data: roomDetails } = await supabaseAdmin
    .from("rooms")
    .select("name, emoji")
    .eq("id", data.room_id)
    .single();

  // Generate rental agreement PDF
  let agreementPdf: Buffer | undefined;
  try {
    const template = DEFAULT_TEMPLATES[("en" as string)] || DEFAULT_TEMPLATES.en;
    agreementPdf = await generateAgreementPdf({
      propertyName: property.name,
      propertyAddress: property.address,
      guestName: data.guest.name,
      guestEmail: data.guest.email,
      roomName: roomDetails?.name || "Room",
      checkIn: data.check_in,
      checkOut: data.check_out,
      nights,
      total: serverTotal,
      bookingRef: booking.booking_ref,
      agreementText: template,
    });
  } catch {
    // PDF failure should not block booking
  }

  // Generate an email verification token. If the guest has not previously verified
  // their email, the booking starts in 'pending' and the confirmation email asks
  // them to click a magic link before the booking is activated.
  let emailVerificationToken: string | undefined;
  if (!guest.email_verified) {
    try {
      emailVerificationToken = await createEmailVerification(booking.id, guest.id);
      // Force the booking back to 'pending' until the token is clicked.
      await supabaseAdmin
        .from("bookings")
        .update({ status: "pending" })
        .eq("id", booking.id);
    } catch (err) {
      console.error("[submitBooking] Failed to create email verification token:", err);
    }
  }

  // Send confirmation email with agreement PDF attached (awaited to ensure delivery, but never blocks booking)
  try {
    await sendBookingConfirmation({
      guestName: data.guest.name,
      guestEmail: data.guest.email,
      bookingRef: booking.booking_ref,
      bookingId: booking.id,
      roomName: roomDetails?.name || "Room",
      roomEmoji: roomDetails?.emoji || "🏠",
      checkIn: data.check_in,
      checkOut: data.check_out,
      nights,
      total: serverTotal,
      extras: data.extras,
      propertyName: property.name,
      propertyAddress: property.address,
      agreementPdf,
      emailVerificationToken,
    });
  } catch {
    // Email failure should not block booking
  }

  return { bookingRef: booking.booking_ref, bookingId: booking.id };
}
