import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { notifySlack } from "@/lib/slack";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { ref } = body;

  if (!ref) return NextResponse.json({ error: "Missing booking ref" }, { status: 400 });

  const supabase = createAdminClient();

  // Get booking
  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select("id, booking_ref, check_in, status, paid, rooms(property_id)")
    .eq("booking_ref", ref)
    .single();

  if (bookingErr || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (booking.status === "cancelled") {
    return NextResponse.json({ error: "Already cancelled" }, { status: 400 });
  }

  if (booking.status === "checked-in" || booking.status === "checked-out") {
    return NextResponse.json({ error: "Cannot cancel a booking that is already checked in" }, { status: 400 });
  }

  // Get cancellation policy
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  let policyHours = 48;
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings")
      .eq("id", room.property_id)
      .single();
    const settings = (prop?.settings || {}) as Record<string, unknown>;
    const policyType = (settings.cancellation_policy as string) || "flexible-48h";
    const hoursMap: Record<string, number> = { "flexible-48h": 48, "flexible-7d": 168, "non-refundable": 0 };
    policyHours = hoursMap[policyType] ?? 48;
  }

  // Check if free cancellation applies
  const checkInDate = new Date(booking.check_in + "T15:00:00");
  const hoursUntilCheckin = (checkInDate.getTime() - Date.now()) / (1000 * 60 * 60);
  const canCancelFree = policyHours > 0 && hoursUntilCheckin > policyHours;

  // Process Stripe refund if eligible
  let refunded = false;
  if (canCancelFree && booking.paid > 0) {
    try {
      const stripe = getStripe();
      if (stripe) {
        const { data: payment } = await supabase
          .from("payments")
          .select("stripe_id")
          .eq("booking_id", booking.id)
          .eq("status", "completed")
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (payment?.stripe_id) {
          await stripe.refunds.create({
            payment_intent: payment.stripe_id,
            reason: "requested_by_customer",
            metadata: { booking_ref: ref, auto_refund: "true" },
          });

          await supabase
            .from("payments")
            .update({ status: "refunded" })
            .eq("stripe_id", payment.stripe_id);

          refunded = true;
        }
      }
    } catch (err) {
      console.error("[Cancel] Stripe refund failed:", err);
      // Continue with cancellation even if refund fails
    }
  }

  // Update booking status
  await supabase
    .from("bookings")
    .update({
      status: "cancelled",
      ...(refunded ? { paid: 0 } : {}),
    })
    .eq("id", booking.id);

  notifySlack(
    `Booking cancelled: #${ref} ${refunded ? "(auto-refunded)" : "(no refund)"}`,
    "booking"
  );

  return NextResponse.json({
    success: true,
    refunded,
    booking_ref: ref,
  });
}
