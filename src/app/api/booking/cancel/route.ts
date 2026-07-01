import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { recordRefund } from "@/lib/stripe/record-refund";
import { notifySlack } from "@/lib/slack";
import { readPolicy, calculateRefund } from "@/lib/cancellation-policy";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";
import { notifyHostBookingCancelled } from "@/lib/push/notify-host";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

export async function POST(request: NextRequest) {
  // Rate limit cancellation attempts. E2E bypass — a full-suite run cancels
  // several fixture bookings from one IP; 5/IP/15min would 429. Same guard-rail
  // (double-locked, inert on Vercel production) as the other E2E bypasses.
  const e2eBypass = isE2ERateLimitBypass();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rl = await rateLimit(`cancel:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }

  const body = await request.json();
  const { ref, email } = body;

  if (!ref) return NextResponse.json({ error: "Missing booking ref" }, { status: 400 });
  if (!email) return NextResponse.json({ error: "Email required for verification" }, { status: 400 });

  const supabase = createAdminClient();

  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select(
      "id, booking_ref, check_in, status, paid, guest_id, stripe_account_id, cancellation_policy_snapshot, rooms(property_id)"
    )
    .eq("booking_ref", ref)
    .single();

  if (bookingErr || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Verify email matches the guest for this booking
  const { data: guest } = await supabase
    .from("guests")
    .select("email")
    .eq("id", (booking as Record<string, unknown>).guest_id as string)
    .single();
  if (!guest || guest.email?.toLowerCase() !== email.toLowerCase()) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (booking.status === "cancelled") {
    return NextResponse.json({ error: "Already cancelled" }, { status: 400 });
  }

  if (booking.status === "checked-in" || booking.status === "checked-out") {
    return NextResponse.json({ error: "Cannot cancel a booking that is already checked in" }, { status: 400 });
  }

  // Resolve policy and property currency
  const cancelRoom = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  let propertyCurrency = "EUR";

  let policy = booking.cancellation_policy_snapshot
    ? readPolicy({ cancellation_policy: booking.cancellation_policy_snapshot })
    : null;
  if (cancelRoom?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings, currency")
      .eq("id", cancelRoom.property_id)
      .single();
    if (!policy) {
      policy = readPolicy((prop?.settings || {}) as Record<string, unknown>);
    }
    if ((prop as { currency?: string | null } | null)?.currency) {
      propertyCurrency = (prop as { currency?: string | null }).currency!;
    }
  }
  if (!policy) policy = readPolicy({});

  const totalPaid = booking.paid || 0;
  const refundCalc = calculateRefund(policy, booking.check_in, totalPaid);

  let refundedAmount = 0;
  let refundFailed = false;

  if (refundCalc.refund_amount > 0 && totalPaid > 0) {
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
          const refund = await stripe.refunds.create(
            {
              payment_intent: payment.stripe_id,
              // Stripe expects an integer cent amount. C-9 (audit): fractional
              // policy refunds (e.g. 50% of an odd total) produced non-integer
              // cents → Stripe rejected the refund → auto-refund silently failed.
              amount: Math.round(refundCalc.refund_amount * 100),
              reason: "requested_by_customer",
              metadata: {
                booking_ref: ref,
                auto_refund: "true",
                refund_percent: String(refundCalc.refund_percent),
              },
            },
            {
              // C-4 (audit): deterministic key dedupes a retried/double-submitted
              // cancellation so the guest isn't refunded twice.
              idempotencyKey: `cancel-refund-${payment.stripe_id}-${Math.round(refundCalc.refund_amount * 100)}`,
              ...(booking.stripe_account_id ? { stripeAccount: booking.stripe_account_id } : {}),
            }
          );

          await supabase
            .from("payments")
            .update({
              status:
                refundCalc.refund_percent === 100 ? "refunded" : "partially_refunded",
            })
            .eq("stripe_id", payment.stripe_id);

          // C-5: record the refund as a negative kind='refund' row so
          // SUM(payments.amount) = net paid and the refund feed sees it.
          await recordRefund(supabase, {
            bookingId: booking.id,
            refundId: refund.id,
            amount: refundCalc.refund_amount,
          });

          refundedAmount = refundCalc.refund_amount;
        }
      }
    } catch (err) {
      console.error("[Cancel] Stripe refund failed:", err);
      refundFailed = true;
    }
  }

  await supabase
    .from("bookings")
    .update({
      status: "cancelled",
      paid: Math.max(0, totalPaid - refundedAmount),
    })
    .eq("id", booking.id);

  // Cancel any scheduled balance charge so the cron doesn't run it after cancellation.
  await supabase
    .from("payments")
    .update({ status: "cancelled" })
    .eq("booking_id", booking.id)
    .eq("kind", "balance")
    .eq("status", "scheduled");

  const refundMsg = refundedAmount > 0
    ? `(refunded ${formatMoney(refundedAmount, normalizeCurrency(propertyCurrency))} / ${refundCalc.refund_percent}%)`
    : refundFailed
    ? "(refund FAILED — manual intervention needed)"
    : "(no refund — outside policy)";
  notifySlack(`Booking cancelled: #${ref} ${refundMsg}`, "booking");

  // Push the host. This route is the guest-initiated cancel path (verified by
  // matching guest email), so the host learns about it from us — they need
  // to know a room just opened up.
  const cancelPropertyId = cancelRoom?.property_id;
  if (cancelPropertyId) {
    const { data: cancelGuest } = await supabase
      .from("guests")
      .select("name")
      .eq("id", (booking as Record<string, unknown>).guest_id as string)
      .single();
    notifyHostBookingCancelled(cancelPropertyId, {
      guestName: (cancelGuest?.name as string | undefined) ?? null,
      bookingRef: ref,
      bookingId: booking.id as string,
    });
  }

  return NextResponse.json({
    success: true,
    refunded: refundedAmount > 0,
    refund_amount: refundedAmount,
    refund_percent: refundCalc.refund_percent,
    refund_failed: refundFailed,
    booking_ref: ref,
  });
}
