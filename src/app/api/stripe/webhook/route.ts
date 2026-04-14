import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";

// ─── Retry helper ───
async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  delayMs = 200
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      await new Promise((r) => setTimeout(r, delayMs * attempt));
    }
  }
  throw new Error("Retry exhausted");
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();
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

  // ─── Idempotency check: skip if already processed ───
  const { data: existingLog } = await supabase
    .from("stripe_webhook_logs")
    .select("id, status")
    .eq("stripe_event_id", event.id)
    .single();

  if (existingLog?.status === "success") {
    return NextResponse.json({ received: true, deduplicated: true });
  }

  // ─── Log the event (insert or update if retrying a failed one) ───
  if (!existingLog) {
    await supabase.from("stripe_webhook_logs").insert({
      stripe_event_id: event.id,
      event_type: event.type,
      status: "processing",
      payload: { event_type: event.type },
    });
  } else {
    await supabase
      .from("stripe_webhook_logs")
      .update({ status: "processing", updated_at: new Date().toISOString() })
      .eq("id", existingLog.id);
  }

  try {
    switch (event.type) {
      /* ─── BOOKING PAYMENTS ─── */
      case "checkout.session.completed": {
        const session = event.data.object;

        // Booking payment
        const bookingRef = session.metadata?.booking_ref;
        if (bookingRef && bookingRef !== "pending") {
          const amountPaid = (session.amount_total || 0) / 100;

          // C-16: Before confirming, check for overlapping confirmed bookings on the same room+dates.
          // If an overlap exists, log it and skip confirmation to prevent double-booking.
          const { data: pendingBooking } = await supabase
            .from("bookings")
            .select("id, room_id, check_in, check_out")
            .eq("booking_ref", bookingRef)
            .single();

          if (pendingBooking) {
            const { data: overlaps } = await supabase
              .from("bookings")
              .select("id, booking_ref")
              .eq("room_id", pendingBooking.room_id)
              .eq("status", "confirmed")
              .neq("booking_ref", bookingRef)
              .lt("check_in", pendingBooking.check_out)
              .gt("check_out", pendingBooking.check_in);

            if (overlaps && overlaps.length > 0) {
              console.error(
                `[Stripe Webhook] C-16: Overlap detected for booking ${bookingRef} on room ${pendingBooking.room_id}. Conflicting bookings: ${overlaps.map((o) => o.booking_ref).join(", ")}. Skipping confirmation.`
              );
              // Return 200 so Stripe does not retry — this is a business-logic conflict, not a transient error.
              break;
            }
          }

          await withRetry(async () => {
            const { error } = await supabase
              .from("bookings")
              .update({ paid: amountPaid, status: "confirmed" })
              .eq("booking_ref", bookingRef);
            if (error) throw error;
          });

          await withRetry(async () => {
            const { data: booking, error } = await supabase
              .from("bookings")
              .select("id")
              .eq("booking_ref", bookingRef)
              .single();
            if (error) throw error;

            if (booking) {
              const { error: insertErr } = await supabase.from("payments").insert({
                booking_id: booking.id,
                amount: amountPaid,
                method: session.payment_method_types?.[0] || "card",
                stripe_id: session.payment_intent as string,
                status: "completed",
              });
              if (insertErr) throw insertErr;
            }
          });

          notifySlack(`Payment received: €${amountPaid} for booking ${bookingRef}`, "payment");
        }

        // Subscription checkout — store customer ID and plan
        const plan = session.metadata?.plan;
        const userId = session.metadata?.user_id;
        if (plan && userId && session.subscription) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
          const customerId = subscription.customer as string;

          await withRetry(async () => {
            const { data: properties, error } = await supabase
              .from("properties")
              .select("id, settings")
              .contains("settings", { owner_user_id: userId })
              .limit(1);
            if (error) throw error;

            if (properties?.[0]) {
              const currentSettings = (properties[0].settings || {}) as Record<string, unknown>;
              const { error: updateErr } = await supabase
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
              if (updateErr) throw updateErr;
            }
          });

          notifySlack(`New subscription: ${plan} plan by user ${userId}`, "payment");
        }

        // Website order payment
        const orderType = session.metadata?.type;
        const orderId = session.metadata?.order_id;
        if (orderType === "website_order" && orderId) {
          await withRetry(async () => {
            const { error } = await supabase
              .from("website_orders")
              .update({ status: "paid", stripe_id: session.payment_intent as string })
              .eq("id", orderId);
            if (error) throw error;
          });
        }
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object;
        const bookingRef = session.metadata?.booking_ref;
        if (bookingRef) {
          await withRetry(async () => {
            const { error } = await supabase
              .from("bookings")
              .update({ status: "cancelled" })
              .eq("booking_ref", bookingRef)
              .eq("status", "pending");
            if (error) throw error;
          });
        }
        break;
      }

      /* ─── SUBSCRIPTION LIFECYCLE ─── */
      case "customer.subscription.updated": {
        const subscription = event.data.object;
        const userId = subscription.metadata?.user_id;
        const plan = subscription.metadata?.plan;

        if (userId && plan) {
          await withRetry(async () => {
            const { data: properties, error } = await supabase
              .from("properties")
              .select("id, settings")
              .contains("settings", { owner_user_id: userId })
              .limit(1);
            if (error) throw error;

            if (properties?.[0]) {
              const currentSettings = (properties[0].settings || {}) as Record<string, unknown>;
              const { error: updateErr } = await supabase
                .from("properties")
                .update({
                  settings: {
                    ...currentSettings,
                    plan: subscription.status === "active" ? plan : "free",
                  },
                })
                .eq("id", properties[0].id);
              if (updateErr) throw updateErr;
            }
          });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        const userId = subscription.metadata?.user_id;

        if (userId) {
          await withRetry(async () => {
            const { data: properties, error } = await supabase
              .from("properties")
              .select("id, settings")
              .contains("settings", { owner_user_id: userId })
              .limit(1);
            if (error) throw error;

            if (properties?.[0]) {
              const currentSettings = (properties[0].settings || {}) as Record<string, unknown>;
              const { error: updateErr } = await supabase
                .from("properties")
                .update({
                  settings: {
                    ...currentSettings,
                    plan: "free",
                    stripe_subscription_id: null,
                  },
                })
                .eq("id", properties[0].id);
              if (updateErr) throw updateErr;
            }
          });
        }
        break;
      }
    }

    // ─── Log success ───
    const processingTime = Date.now() - startTime;
    await supabase
      .from("stripe_webhook_logs")
      .update({
        status: "success",
        processing_time_ms: processingTime,
        updated_at: new Date().toISOString(),
      })
      .eq("stripe_event_id", event.id);

    return NextResponse.json({ received: true });
  } catch (err) {
    // ─── Log error ───
    const processingTime = Date.now() - startTime;
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error(`[Stripe Webhook] Error processing ${event.type} (${event.id}):`, err);

    await supabase
      .from("stripe_webhook_logs")
      .update({
        status: "error",
        error_message: errorMessage,
        processing_time_ms: processingTime,
        updated_at: new Date().toISOString(),
      })
      .eq("stripe_event_id", event.id);

    // Return 500 so Stripe will retry the webhook
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
