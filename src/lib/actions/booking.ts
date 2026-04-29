"use server";

import { findOrCreateGuest } from "@/lib/data/guests";
import { createBooking } from "@/lib/data/bookings";
import { sendBookingConfirmation } from "@/lib/email/booking-confirmation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyByRoomId } from "@/lib/supabase/get-property-id";
import { generateAgreementPdf } from "@/lib/agreements/generate-pdf";
import { DEFAULT_TEMPLATES } from "@/lib/agreements/templates";
import { readPolicy } from "@/lib/cancellation-policy";
import { readPaymentPolicy, calculateSplit } from "@/lib/payment-policy";
import { readBankTransfer } from "@/lib/bank-transfer";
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
  // Resolve the property via the room_id the widget submitted — this is the
  // canonical public path (guest widget has no session). The old getProperty()
  // required an authenticated host and threw for guest bookings, which the
  // widget masked with a client-generated booking ref. Now we fail loud here
  // instead of letting a phantom ref be minted downstream.
  const property = await getPropertyByRoomId(data.room_id);
  if (!property) {
    throw new Error("Unable to find the property for this booking. Please try again.");
  }

  // Payment-channel gate (#48). The widget's Stripe checkout step silently
  // falls through to a fake confirmation when Stripe returns no URL (i.e.
  // property has no Connect account). Without this guard, a pre-Connect host
  // accumulates pending bookings they can never collect on. Refuse the write
  // at the server layer so no client (widget, curl, malicious replay) can
  // create a booking on a property that has no way to receive payment.
  const bank = readBankTransfer(property.settings);
  const canCharge = property.stripe_charges_enabled === true;
  const canPayAtProperty = property.settings.allow_pay_at_property === true;
  const canBankTransfer = bank.enabled === true;
  if (!canCharge && !canPayAtProperty && !canBankTransfer) {
    throw new Error(
      "This property is not accepting online bookings yet. The host needs to finish their payment setup. Please contact them directly."
    );
  }

  // If the guest picked 'card' but the property has no Stripe, reject early
  // rather than letting the widget mint a fake confirmation on Stripe
  // failure. Pay-at-property and bank-transfer paths are still allowed when
  // their respective flags are on.
  if (data.payMethod === "card" && !canCharge) {
    throw new Error(
      "Online card payment isn't available for this property yet. Please choose pay-at-property or bank transfer if offered."
    );
  }

  // H-12: Wrap the rest of the flow in try/catch so a booking creation failure
  // after a guest upsert is logged and returns a proper error response
  // rather than throwing an unhandled rejection.
  let guest: Awaited<ReturnType<typeof findOrCreateGuest>>;
  try {
    guest = await findOrCreateGuest(data.guest);
  } catch (err) {
    console.error("[submitBooking] Failed to resolve guest:", err);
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
  // If this insert fails, roll back the booking to avoid orphan records.
  try {
    if (split.has_balance) {
      const { error } = await supabaseAdmin.from("payments").insert([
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
      if (error) throw error;
    } else {
      const { error } = await supabaseAdmin.from("payments").insert({
        booking_id: booking.id,
        amount: split.deposit_amount,
        kind: "full",
        status: "scheduled",
        method: data.payMethod,
      });
      if (error) throw error;
    }
  } catch (err) {
    // Roll back the booking so the room slot is freed and no orphan exists
    console.error("[submitBooking] Payment schedule insert failed — rolling back booking:", err);
    try {
      await supabaseAdmin.from("bookings").delete().eq("id", booking.id);
    } catch {
      // Rollback best-effort; log is enough
    }
    throw new Error("Unable to initialize payment schedule. Please try again.");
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
