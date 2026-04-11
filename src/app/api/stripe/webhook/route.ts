import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing signature or webhook secret" }, { status: 400 });
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("[Stripe Webhook] Signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const supabase = createAdminClient();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const bookingRef = session.metadata?.booking_ref;
      const amountPaid = (session.amount_total || 0) / 100;

      if (bookingRef) {
        // Update booking: mark as paid
        const { error } = await supabase
          .from("bookings")
          .update({
            paid: amountPaid,
            status: "confirmed",
          })
          .eq("booking_ref", bookingRef);

        if (error) {
          console.error("[Stripe Webhook] Failed to update booking:", error);
        } else {
          console.log(`[Stripe Webhook] Booking ${bookingRef} paid: €${amountPaid}`);
        }

        // Create payment record
        const { data: booking } = await supabase
          .from("bookings")
          .select("id")
          .eq("booking_ref", bookingRef)
          .single();

        if (booking) {
          await supabase.from("payments").insert({
            booking_id: booking.id,
            amount: amountPaid,
            method: session.payment_method_types?.[0] || "card",
            stripe_id: session.payment_intent as string,
            status: "completed",
          });
        }
      }
      break;
    }

    case "checkout.session.expired": {
      const session = event.data.object;
      const bookingRef = session.metadata?.booking_ref;

      if (bookingRef) {
        // Mark booking as cancelled if payment expired
        await supabase
          .from("bookings")
          .update({ status: "cancelled" })
          .eq("booking_ref", bookingRef)
          .eq("status", "pending");

        console.log(`[Stripe Webhook] Payment expired for ${bookingRef}`);
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
