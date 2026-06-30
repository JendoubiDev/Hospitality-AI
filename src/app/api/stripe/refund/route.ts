import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";
import { z } from "zod";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

const refundSchema = z.object({
  bookingId: z.string().uuid(),
  reason: z.string().max(500).optional(),
  /** Partial refund amount in euros. Omit for full refund. */
  amount: z.number().positive().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    const body = await request.json();
    const parsed = refundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Verify booking belongs to ANY property the user owns or collaborates on
    const { data: bookingCheck } = await supabase
      .from("bookings")
      .select("id, stripe_account_id, rooms!inner(property_id, properties!inner(currency))")
      .eq("id", parsed.data.bookingId)
      .in("rooms.property_id", ownedIds)
      .single();
    if (!bookingCheck) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Get the payment record for this booking
    const { data: payment, error: paymentErr } = await supabase
      .from("payments")
      .select("id, stripe_id, amount, status")
      .eq("booking_id", parsed.data.bookingId)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (paymentErr || !payment?.stripe_id) {
      return NextResponse.json({ error: "No completed payment found for this booking" }, { status: 404 });
    }

    // Validate partial refund amount against remaining refundable balance.
    if (parsed.data.amount !== undefined) {
      const { data: priorRefunds } = await supabase
        .from("payments")
        .select("amount")
        .eq("booking_id", parsed.data.bookingId)
        .eq("status", "refunded");
      const alreadyRefunded = (priorRefunds ?? []).reduce(
        (s, r) => s + ((r.amount as number) ?? 0),
        0,
      );
      if (parsed.data.amount > (payment.amount ?? 0) - alreadyRefunded) {
        return NextResponse.json(
          { error: "Refund exceeds remaining balance" },
          { status: 422 },
        );
      }
    }

    // Create refund in Stripe — partial if amount specified, full otherwise
    const refundAmountCents = parsed.data.amount
      ? Math.round(parsed.data.amount * 100)
      : undefined; // undefined → Stripe refunds the full PaymentIntent amount

    const refund = await stripe.refunds.create(
      {
        payment_intent: payment.stripe_id,
        ...(refundAmountCents !== undefined && { amount: refundAmountCents }),
        reason: "requested_by_customer",
        metadata: {
          booking_id: parsed.data.bookingId,
          reason: parsed.data.reason || "Manager initiated refund",
        },
      },
      {
        // C-4 (audit): deterministic key so a double-clicked / retried refund of
        // the same amount is deduped by Stripe rather than over-refunding the host.
        idempotencyKey: `refund-${payment.stripe_id}-${refundAmountCents ?? "full"}`,
        ...(bookingCheck.stripe_account_id ? { stripeAccount: bookingCheck.stripe_account_id } : {}),
      }
    );

    const refundedAmount = refund.amount / 100;
    const isFullRefund = refundedAmount >= (payment.amount ?? 0);

    // Update payment status
    await supabase
      .from("payments")
      .update({ status: isFullRefund ? "refunded" : "partially_refunded" })
      .eq("id", payment.id);

    // Cancel any scheduled balance payment so charge-balances cron doesn't
    // retry a now-refunded booking the following morning.
    if (isFullRefund) {
      await supabase
        .from("payments")
        .update({ status: "cancelled" })
        .eq("booking_id", parsed.data.bookingId)
        .eq("status", "scheduled");
    }

    // Update booking: full refund → cancelled + paid=0; partial → reduce paid
    if (isFullRefund) {
      await supabase
        .from("bookings")
        .update({ status: "cancelled", paid: 0 })
        .eq("id", parsed.data.bookingId);
    } else {
      const { data: currentBooking } = await supabase
        .from("bookings")
        .select("paid")
        .eq("id", parsed.data.bookingId)
        .single();
      const newPaid = Math.max(0, (currentBooking?.paid ?? 0) - refundedAmount);
      await supabase
        .from("bookings")
        .update({ paid: newPaid })
        .eq("id", parsed.data.bookingId);
    }

    // Get booking ref for notification
    const { data: booking } = await supabase
      .from("bookings")
      .select("booking_ref")
      .eq("id", parsed.data.bookingId)
      .single();

    const bookingRoom = Array.isArray(bookingCheck?.rooms) ? bookingCheck?.rooms[0] : bookingCheck?.rooms;
    const bookingProp = Array.isArray((bookingRoom as Record<string, unknown> | null)?.properties) ? ((bookingRoom as Record<string, unknown>)?.properties as { currency?: string | null }[])[0] : (bookingRoom as Record<string, unknown> | null)?.properties as { currency?: string | null } | null;
    const refundCur = normalizeCurrency(bookingProp?.currency);

    notifySlack(
      `Refund processed: ${formatMoney(refund.amount / 100, refundCur, { decimals: 2 })} for booking ${booking?.booking_ref || parsed.data.bookingId}`,
      "payment"
    );

    return NextResponse.json({
      success: true,
      refundId: refund.id,
      amount: refund.amount / 100,
    });
  } catch (err) {
    console.error("[api/stripe/refund]", err);
    return NextResponse.json(
      { error: "Refund failed" },
      { status: 500 }
    );
  }
}
