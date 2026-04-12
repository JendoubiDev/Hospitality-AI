import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";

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
    /* ─── BOOKING PAYMENTS ─── */
    case "checkout.session.completed": {
      const session = event.data.object;

      // Booking payment
      const bookingRef = session.metadata?.booking_ref;
      if (bookingRef && bookingRef !== "pending") {
        const amountPaid = (session.amount_total || 0) / 100;
        const { error } = await supabase
          .from("bookings")
          .update({ paid: amountPaid, status: "confirmed" })
          .eq("booking_ref", bookingRef);

        if (error) {
          console.error("[Stripe Webhook] Failed to update booking:", error);
        }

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

        notifySlack(`Payment received: €${amountPaid} for booking ${bookingRef}`, "payment");
      }

      // Subscription checkout — store customer ID and plan
      const plan = session.metadata?.plan;
      const userId = session.metadata?.user_id;
      if (plan && userId && session.subscription) {
        const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
        const customerId = subscription.customer as string;

        const { data: properties } = await supabase
          .from("properties")
          .select("id, settings")
          .contains("settings", { owner_user_id: userId })
          .limit(1);

        if (properties?.[0]) {
          const currentSettings = (properties[0].settings || {}) as Record<string, unknown>;
          await supabase
            .from("properties")
            .update({
              settings: {
                ...currentSettings,
                plan,
                stripe_customer_id: customerId,
                stripe_subscription_id: subscription.id,
              },
            })
            .eq("id", properties[0].id);
        }

        notifySlack(`New subscription: ${plan} plan by user ${userId}`, "payment");
      }

      // Website order payment
      const orderType = session.metadata?.type;
      const orderId = session.metadata?.order_id;
      if (orderType === "website_order" && orderId) {
        await supabase
          .from("website_orders")
          .update({
            status: "paid",
            stripe_id: session.payment_intent as string,
          })
          .eq("id", orderId);
      }
      break;
    }

    case "checkout.session.expired": {
      const session = event.data.object;
      const bookingRef = session.metadata?.booking_ref;
      if (bookingRef) {
        await supabase
          .from("bookings")
          .update({ status: "cancelled" })
          .eq("booking_ref", bookingRef)
          .eq("status", "pending");
      }
      break;
    }

    /* ─── SUBSCRIPTION LIFECYCLE ─── */
    case "customer.subscription.updated": {
      const subscription = event.data.object;
      const userId = subscription.metadata?.user_id;
      const plan = subscription.metadata?.plan;

      if (userId && plan) {
        // Update plan in property settings
        const { data: properties } = await supabase
          .from("properties")
          .select("id, settings")
          .contains("settings", { owner_user_id: userId })
          .limit(1);

        if (properties?.[0]) {
          const currentSettings = (properties[0].settings || {}) as Record<string, unknown>;
          await supabase
            .from("properties")
            .update({
              settings: {
                ...currentSettings,
                plan: subscription.status === "active" ? plan : "free",
              },
            })
            .eq("id", properties[0].id);
        }
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object;
      const userId = subscription.metadata?.user_id;

      if (userId) {
        // Downgrade to free
        const { data: properties } = await supabase
          .from("properties")
          .select("id, settings")
          .contains("settings", { owner_user_id: userId })
          .limit(1);

        if (properties?.[0]) {
          const currentSettings = (properties[0].settings || {}) as Record<string, unknown>;
          await supabase
            .from("properties")
            .update({
              settings: {
                ...currentSettings,
                plan: "free",
                stripe_subscription_id: null,
              },
            })
            .eq("id", properties[0].id);
        }
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
