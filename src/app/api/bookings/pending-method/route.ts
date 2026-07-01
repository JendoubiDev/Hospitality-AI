import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readBankTransfer } from "@/lib/bank-transfer";
import { dbErrorResponse } from "@/lib/api-error";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";
import { sendBankTransferInstructions } from "@/lib/email/bank-transfer";
import { normalizeCurrency } from "@/lib/currency";
import { isTwilioVerifyConfigured } from "@/lib/twilio";

/**
 * Mark a newly-created booking as "pending non-Stripe payment" and compute the
 * payment deadline. Called by the widget when the guest picks "Pay at property"
 * or "Bank transfer" instead of going through Stripe Checkout.
 *
 * Auth: intentionally unauthenticated — called anonymously from the booking
 * widget right after submitBooking. The .eq("status", "pending") guard below
 * is the security invariant: only bookings already in pending state can have
 * their payment method set. A confirmed/checked-in booking cannot be
 * downgraded by any caller regardless of knowing the booking_ref.
 */

export async function POST(request: NextRequest) {
  // E2E bypass — one call per unpaid booking; 20/IP/15min would 429 across a
  // full-suite run. Same guard-rail as the other E2E rate-limit bypasses.
  const e2eBypass = isE2ERateLimitBypass();

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rl = await rateLimit(`pending-method:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json();
  const { ref, method } = body;
  if (!ref || !["on_arrival", "bank_transfer"].includes(method)) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Look up the booking by booking_ref (client only has the ref, not the UUID).
  // Guard: only pending bookings can have their payment method set — a confirmed
  // or checked-in booking cannot be downgraded by any caller.
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, booking_ref, total, check_in, status, guests(name, email, phone_verified, language), rooms(property_id)")
    .eq("booking_ref", ref)
    .eq("status", "pending")
    .single();

  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  // #314: mirror the submitBooking conditional-OTP gate. Both methods here are
  // unpaid (on_arrival / bank_transfer) and hold the calendar with no money
  // down, so they require a verified phone. submitBooking already gates the
  // widget path on `pay_option`, but a direct API caller can omit pay_option to
  // create a pending booking and then label it unpaid here — closing that
  // bypass. Twilio-down fallback preserved: when verification is unavailable
  // (isTwilioVerifyConfigured() false) we allow it, exactly as the gate does,
  // so the legitimate Twilio-outage path isn't broken (the booking stays
  // pending under the email-verification cascade).
  const bookingGuest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
  if (!bookingGuest?.phone_verified && isTwilioVerifyConfigured()) {
    return NextResponse.json(
      { error: "Phone verification is required to reserve without upfront payment. Please verify your phone number and try again." },
      { status: 403 },
    );
  }

  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  let bankConfig = readBankTransfer({});
  let propertyName = "the property";
  let propertyCurrency = "EUR";
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("name, settings, currency")
      .eq("id", room.property_id)
      .single();
    if (prop?.name) propertyName = prop.name;
    bankConfig = readBankTransfer((prop?.settings || {}) as Record<string, unknown>);
    propertyCurrency = (prop as { currency?: string | null } | null)?.currency || "EUR";
  }

  const dueAt =
    method === "bank_transfer"
      ? new Date(Date.now() + bankConfig.deadline_days * 86400000).toISOString()
      : null;

  const { error } = await supabase
    .from("bookings")
    .update({
      pending_payment_method: method,
      payment_due_at: dueAt,
      status: "pending",
    })
    .eq("id", booking.id);

  if (error) return dbErrorResponse(error, "bookings/pending-method");

  // Fire-and-forget instruction email for bank transfers
  if (method === "bank_transfer" && dueAt && bankConfig.enabled) {
    const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
    if (guest?.email) {
      try {
        await sendBankTransferInstructions({
          guestName: guest.name || "",
          guestEmail: guest.email,
          bookingRef: booking.booking_ref,
          propertyName,
          amount: booking.total || 0,
          checkIn: booking.check_in,
          dueAt,
          bank: bankConfig,
          currency: normalizeCurrency(propertyCurrency),
          language: guest.language ?? null,
        });
      } catch (err) {
        console.error("[pending-method] bank transfer email failed:", err);
      }
    }
  }

  return NextResponse.json({ success: true, payment_due_at: dueAt });
}
