import { NextRequest, NextResponse, after } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";
import { sendPaymentReceipt } from "@/lib/email/payment-receipt";
import { notifyHostPaymentReceived } from "@/lib/push/notify-host";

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
    // Most common cause: STRIPE_WEBHOOK_SECRET rotated or endpoint URL changed —
    // the signing secret in Vercel env must match the Dashboard endpoint's secret.
    console.error("[stripe/webhook] Signature verification FAILED — check STRIPE_WEBHOOK_SECRET matches the Stripe Dashboard endpoint:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (Date.now() / 1000 - event.created > 300) {
    return NextResponse.json({ error: "Stale event" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // ─── Atomic idempotency: INSERT first; handle 23505 conflict ───
  // This avoids the TOCTOU race where two concurrent deliveries both pass
  // the SELECT check and both proceed to process the same event.
  let logId: string | null = null;

  const { data: newLog, error: insertErr } = await supabase
    .from("stripe_webhook_logs")
    .insert({
      stripe_event_id: event.id,
      event_type: event.type,
      status: "processing",
    })
    .select("id")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      // Row already exists — check its status
      const { data: existingLog } = await supabase
        .from("stripe_webhook_logs")
        .select("id, status")
        .eq("stripe_event_id", event.id)
        .single();

      if (existingLog?.status === "success") {
        return NextResponse.json({ received: true, deduplicated: true });
      }
      if (existingLog?.status === "processing") {
        // Another instance is currently handling this event; let Stripe's
        // delivery guarantee eventually confirm it via the success status.
        return NextResponse.json({ received: true, deduplicated: true });
      }
      if (existingLog) {
        // "error" status — retry: reclaim and reprocess
        await supabase
          .from("stripe_webhook_logs")
          .update({ status: "processing", updated_at: new Date().toISOString() })
          .eq("id", existingLog.id);
        logId = existingLog.id;
      }
    } else {
      throw insertErr;
    }
  } else {
    logId = newLog?.id ?? null;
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

          // Distinguish deposit-only vs full payment based on metadata set in checkout
          const paymentKind = (session.metadata?.payment_kind as "deposit" | "full") || "full";

          // Pull the underlying PaymentIntent so we can capture the saved payment_method
          // (needed for off-session balance charges later).
          let savedPaymentMethod: string | null = null;
          if (session.payment_intent) {
            try {
              const pi = await stripe.paymentIntents.retrieve(session.payment_intent as string);
              savedPaymentMethod = (pi.payment_method as string) || null;
            } catch (piErr) {
              console.error("[Stripe Webhook] Failed to retrieve PaymentIntent:", piErr);
            }
          }

          await withRetry(async () => {
            const update: Record<string, unknown> = { status: "confirmed" };
            if (paymentKind === "deposit") {
              // Deposit only — paid increments by amountPaid; balance comes later
              const { data: current } = await supabase
                .from("bookings")
                .select("paid")
                .eq("booking_ref", bookingRef)
                .single();
              update.paid = (current?.paid || 0) + amountPaid;
              if (session.customer) update.stripe_customer_id = session.customer as string;
              if (savedPaymentMethod) update.stripe_payment_method = savedPaymentMethod;
            } else {
              update.paid = amountPaid;
            }
            const { error } = await supabase
              .from("bookings")
              .update(update)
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
            if (!booking) return;

            // Look for an existing scheduled payment row of the right kind that we
            // pre-created in submitBooking. If found, update it to 'completed';
            // otherwise insert a fresh row (fallback for legacy / full payments).
            const { data: scheduled } = await supabase
              .from("payments")
              .select("id")
              .eq("booking_id", booking.id)
              .eq("kind", paymentKind === "deposit" ? "deposit" : "full")
              .eq("status", "scheduled")
              .limit(1)
              .maybeSingle();

            if (scheduled) {
              const { error: updErr } = await supabase
                .from("payments")
                .update({
                  status: "completed",
                  stripe_id: session.payment_intent as string,
                  amount: amountPaid,
                })
                .eq("id", scheduled.id);
              if (updErr) throw updErr;
            } else {
              const { error: insertErr } = await supabase.from("payments").insert({
                booking_id: booking.id,
                amount: amountPaid,
                method: session.payment_method_types?.[0] || "card",
                stripe_id: session.payment_intent as string,
                status: "completed",
                kind: paymentKind === "deposit" ? "deposit" : "full",
              });
              if (insertErr) throw insertErr;
            }
          });

          notifySlack(`Payment received: €${amountPaid} for booking ${bookingRef}`, "payment");

          // Web Push to host (respects payment_received preference). Done
          // before after() because the host wants the ping fast — receipt
          // email + PDF can lag without affecting the notification.
          try {
            const { data: pushBooking } = await supabase
              .from("bookings")
              .select("id, guests(name), rooms(property_id)")
              .eq("booking_ref", bookingRef)
              .single();
            const pushGuest = (pushBooking as { guests?: { name?: string } | { name?: string }[] } | null)?.guests;
            const pushGuestName = (Array.isArray(pushGuest) ? pushGuest[0]?.name : pushGuest?.name) ?? null;
            const pushRoom = (pushBooking as { rooms?: { property_id?: string } | { property_id?: string }[] } | null)?.rooms;
            const pushPropertyId = (Array.isArray(pushRoom) ? pushRoom[0]?.property_id : pushRoom?.property_id) ?? null;
            if (pushPropertyId && pushBooking?.id) {
              notifyHostPaymentReceived(pushPropertyId, {
                guestName: pushGuestName,
                amount: amountPaid,
                bookingRef,
                bookingId: pushBooking.id as string,
              });
            }
          } catch (pushErr) {
            console.error("[Stripe Webhook] push lookup failed", pushErr);
          }

          // ─── Defer email + PDF generation post-response via after() ──────────
          // These are non-critical side-effects that must not block the 200 OK
          // we owe Stripe within its timeout window.
          after(async () => {
            // Send payment receipt email
            try {
              const { data: fullBooking } = await supabase
                .from("bookings")
                .select("id, booking_ref, check_in, check_out, total, paid, extras, guests(name, email), rooms(name, property_id)")
                .eq("booking_ref", bookingRef)
                .single();

              if (fullBooking) {
                const guest = Array.isArray(fullBooking.guests) ? fullBooking.guests[0] : fullBooking.guests;
                const room = Array.isArray(fullBooking.rooms) ? fullBooking.rooms[0] : fullBooking.rooms;

                let propertyName = "Your Property";
                let propertyAddress = "";
                let vatRate = 0;
                if (room?.property_id) {
                  const { data: prop } = await supabase
                    .from("properties")
                    .select("name, address, settings")
                    .eq("id", room.property_id)
                    .single();
                  if (prop) {
                    propertyName = prop.name || propertyName;
                    propertyAddress = prop.address || propertyAddress;
                    vatRate = (prop.settings as { vatRate?: number })?.vatRate || 0;
                  }
                }

                const nights = Math.round(
                  (new Date(fullBooking.check_out).getTime() - new Date(fullBooking.check_in).getTime()) / (1000 * 60 * 60 * 24)
                );
                const extras = Array.isArray(fullBooking.extras) ? fullBooking.extras as Array<{ name: string; price: number }> : [];

                await sendPaymentReceipt({
                  guestName: guest?.name || "Guest",
                  guestEmail: guest?.email || "",
                  bookingRef,
                  roomName: room?.name || "Room",
                  checkIn: fullBooking.check_in,
                  checkOut: fullBooking.check_out,
                  nights,
                  total: fullBooking.total || amountPaid,
                  paid: amountPaid,
                  extras,
                  paymentMethod: session.payment_method_types?.[0] || "card",
                  stripeId: (session.payment_intent as string) || "",
                  propertyName,
                  propertyAddress,
                  vatRate,
                });
              }
            } catch (emailErr) {
              console.error("[Stripe Webhook] Payment receipt email failed:", emailErr);
            }

            // Auto-generate rental agreement PDF
            try {
              const { data: agrBooking } = await supabase
                .from("bookings")
                .select("id, booking_ref, check_in, check_out, total, guests(name, email), rooms(name, property_id)")
                .eq("booking_ref", bookingRef)
                .single();

              if (agrBooking) {
                const { data: existingAgr } = await supabase
                  .from("rental_agreements")
                  .select("id")
                  .eq("booking_id", agrBooking.id)
                  .single();

                if (!existingAgr) {
                  const agrGuest = Array.isArray(agrBooking.guests) ? agrBooking.guests[0] : agrBooking.guests;
                  const agrRoom = Array.isArray(agrBooking.rooms) ? agrBooking.rooms[0] : agrBooking.rooms;

                  // Skip agreement generation if property is unknown (defensive — should not happen for real bookings)
                  if (!agrRoom?.property_id) return;

                  const agrPropertyId = agrRoom.property_id;
                  let agrPropertyName = "Property";
                  let agrPropertyAddress = "";
                  let agrLocale = "en";

                  const { data: agrProp } = await supabase
                    .from("properties")
                    .select("name, address, settings")
                    .eq("id", agrPropertyId)
                    .single();
                  if (agrProp) {
                    agrPropertyName = agrProp.name || agrPropertyName;
                    agrPropertyAddress = agrProp.address || agrPropertyAddress;
                    agrLocale = ((agrProp.settings as Record<string, unknown>)?.language as string) || "en";
                  }

                  const { DEFAULT_TEMPLATES } = await import("@/lib/agreements/templates");
                  const { generateAgreementPdf } = await import("@/lib/agreements/generate-pdf");

                  const agrTemplate = DEFAULT_TEMPLATES[agrLocale] || DEFAULT_TEMPLATES.en;
                  const agrNights = Math.round(
                    (new Date(agrBooking.check_out).getTime() - new Date(agrBooking.check_in).getTime()) / (1000 * 60 * 60 * 24)
                  );

                  const pdfBuffer = await generateAgreementPdf({
                    propertyName: agrPropertyName,
                    propertyAddress: agrPropertyAddress,
                    guestName: agrGuest?.name || "Guest",
                    guestEmail: agrGuest?.email || "",
                    roomName: agrRoom?.name || "Room",
                    checkIn: agrBooking.check_in,
                    checkOut: agrBooking.check_out,
                    nights: agrNights,
                    total: agrBooking.total || 0,
                    bookingRef: agrBooking.booking_ref || agrBooking.id,
                    agreementText: agrTemplate,
                  });

                  const fileName = `agreements/${agrPropertyId}/${agrBooking.id}.pdf`;
                  await supabase.storage
                    .from("documents")
                    .upload(fileName, pdfBuffer, { contentType: "application/pdf", upsert: true });

                  await supabase
                    .from("rental_agreements")
                    .insert({
                      booking_id: agrBooking.id,
                      property_id: agrPropertyId,
                      template_snapshot: agrTemplate,
                      pdf_url: fileName,
                      status: "pending",
                    });
                }
              }
            } catch (agrErr) {
              console.error("[Stripe Webhook] Agreement generation failed:", agrErr);
            }
          });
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
        const effectivePlan = subscription.status === "active" ? plan : "free";
        // cancel_at_period_end=true means the user cancelled but keeps access until period end
        const cancelAtPeriodEnd = subscription.cancel_at_period_end ?? false;
        const cancelAt = subscription.cancel_at
          ? new Date(subscription.cancel_at * 1000).toISOString()
          : null;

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
                  // Canonical column — keep current plan active until period end
                  plan: effectivePlan,
                  // Keep settings JSONB in sync; surface cancellation state to billing UI
                  settings: {
                    ...currentSettings,
                    plan: effectivePlan,
                    stripe_cancel_at_period_end: cancelAtPeriodEnd,
                    stripe_cancel_at: cancelAt,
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

      /* ─── CHARGE EVENTS ─── */
      case "charge.refunded": {
        // A refund was issued (possibly outside our own /api/stripe/refund route, e.g. via Stripe Dashboard).
        // Sync the booking's paid amount to match what Stripe actually holds.
        const charge = event.data.object as { payment_intent?: string; amount_refunded?: number; amount?: number };
        if (charge.payment_intent) {
          const { data: payment } = await supabase
            .from("payments")
            .select("id, booking_id, amount")
            .eq("stripe_id", charge.payment_intent as string)
            .eq("status", "completed")
            .maybeSingle();

          if (payment?.booking_id) {
            const amountRefunded = (charge.amount_refunded ?? 0) / 100;
            const originalAmount = (charge.amount ?? 0) / 100;
            const netPaid = Math.max(0, originalAmount - amountRefunded);
            const isFullRefund = netPaid === 0;

            await supabase
              .from("payments")
              .update({ status: isFullRefund ? "refunded" : "partially_refunded" })
              .eq("id", payment.id);

            if (isFullRefund) {
              await supabase
                .from("bookings")
                .update({ status: "cancelled", paid: 0 })
                .eq("id", payment.booking_id);
            } else {
              await supabase
                .from("bookings")
                .update({ paid: netPaid })
                .eq("id", payment.booking_id);
            }
          }
        }
        break;
      }

      case "charge.dispute.created": {
        const dispute = event.data.object as { payment_intent?: string; amount?: number; reason?: string; id?: string };
        console.error(
          `[Stripe Webhook] DISPUTE CREATED: ${dispute.id} | PI: ${dispute.payment_intent} | amount: ${(dispute.amount ?? 0) / 100} | reason: ${dispute.reason}`
        );
        notifySlack(
          `⚠️ Chargeback dispute created: ${dispute.id} | €${((dispute.amount ?? 0) / 100).toFixed(2)} | reason: ${dispute.reason}`,
          "payment"
        );
        // Flag the booking as disputed so the manager sees it
        if (dispute.payment_intent) {
          const { data: payment } = await supabase
            .from("payments")
            .select("id, booking_id")
            .eq("stripe_id", dispute.payment_intent as string)
            .maybeSingle();
          if (payment?.booking_id) {
            await supabase
              .from("bookings")
              .update({ status: "disputed" })
              .eq("id", payment.booking_id);
          }
        }
        break;
      }

      case "charge.dispute.closed": {
        const dispute = event.data.object as { payment_intent?: string; status?: string; id?: string };
        const won = dispute.status === "won";
        console.log(`[Stripe Webhook] Dispute ${dispute.id} closed: ${dispute.status}`);
        notifySlack(
          `${won ? "✅" : "❌"} Dispute ${dispute.id} closed (${dispute.status})`,
          "payment"
        );
        // Restore booking status if dispute was won
        if (won && dispute.payment_intent) {
          const { data: payment } = await supabase
            .from("payments")
            .select("id, booking_id")
            .eq("stripe_id", dispute.payment_intent as string)
            .maybeSingle();
          if (payment?.booking_id) {
            await supabase
              .from("bookings")
              .update({ status: "confirmed" })
              .eq("id", payment.booking_id)
              .eq("status", "disputed");
          }
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const pi = event.data.object as { id?: string; last_payment_error?: { message?: string }; metadata?: { booking_ref?: string } };
        const bookingRef = pi.metadata?.booking_ref;
        const failureMsg = pi.last_payment_error?.message || "Unknown error";
        console.error(`[Stripe Webhook] PaymentIntent failed: ${pi.id} | ${failureMsg} | booking: ${bookingRef}`);
        // Cancel the pending booking so the room is freed up
        if (bookingRef) {
          await supabase
            .from("bookings")
            .update({ status: "cancelled" })
            .eq("booking_ref", bookingRef)
            .eq("status", "pending");
        }
        break;
      }

      /* ─── PAYMENT FAILURES (subscription expiry warning) ─── */
      case "invoice.payment_failed": {
        const invoice = event.data.object as { customer?: string; attempt_count?: number; subscription?: string };
        const customerId = invoice.customer as string | undefined;

        if (customerId && invoice.subscription) {
          // Find the property owner via indexed column
          const { data: prop } = await supabase
            .from("properties")
            .select("id, name, settings, owner_user_id, stripe_customer_id")
            .eq("stripe_customer_id", customerId)
            .maybeSingle();

          if (prop) {
            const settings = (prop.settings || {}) as Record<string, unknown>;
            const ownerUserId =
              (prop.owner_user_id as string | null) ||
              (settings.owner_user_id as string | undefined);

            if (ownerUserId) {
              const { data: ownerRes } = await supabase.auth.admin.getUserById(ownerUserId);
              const owner = ownerRes?.user;

              if (owner?.email) {
                // Send warning email via Resend
                try {
                  const { resend } = await import("@/lib/email/resend");
                  if (resend) {
                    await resend.emails.send({
                      from: "Bedly <billing@bedly.io>",
                      to: owner.email,
                      subject: `Payment failed — your Bedly subscription needs attention`,
                      html: `
                        <div style="font-family:-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:40px 20px">
                          <h1 style="font-size:20px;color:#1a1a1a">Payment Failed</h1>
                          <p style="color:#666;line-height:1.6">
                            We were unable to process the payment for your <strong>${(settings.plan as string) || "Pro"}</strong> plan subscription for <strong>${prop.name}</strong>.
                          </p>
                          <p style="color:#666;line-height:1.6">
                            ${invoice.attempt_count && invoice.attempt_count >= 3
                              ? "This is the final attempt. Your plan will be downgraded to Free if the payment is not resolved."
                              : "We'll try again in a few days. Please update your payment method to avoid service interruption."
                            }
                          </p>
                          <a href="${process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin}/manager/settings/account" style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:16px">
                            Update Payment Method
                          </a>
                          <p style="font-size:12px;color:#999;margin-top:32px">If you have questions, contact billing@bedly.io</p>
                        </div>
                      `,
                    });
                  }
                } catch (emailErr) {
                  console.error("[Stripe Webhook] Subscription warning email failed:", emailErr);
                }
              }
            }

            notifySlack(`Payment failed for ${prop.name} (attempt ${invoice.attempt_count || 1})`, "payment");
          }
        }
        break;
      }
    }

    // ─── Log success ───
    const processingTime = Date.now() - startTime;
    const successFilter = logId
      ? supabase.from("stripe_webhook_logs").update({ status: "success", processing_time_ms: processingTime, updated_at: new Date().toISOString() }).eq("id", logId)
      : supabase.from("stripe_webhook_logs").update({ status: "success", processing_time_ms: processingTime, updated_at: new Date().toISOString() }).eq("stripe_event_id", event.id);
    await successFilter;

    return NextResponse.json({ received: true });
  } catch (err) {
    // ─── Log error ───
    const processingTime = Date.now() - startTime;
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error(`[Stripe Webhook] Error processing ${event.type} (${event.id}):`, err);

    const errorFilter = logId
      ? supabase.from("stripe_webhook_logs").update({ status: "error", error_message: errorMessage, processing_time_ms: processingTime, updated_at: new Date().toISOString() }).eq("id", logId)
      : supabase.from("stripe_webhook_logs").update({ status: "error", error_message: errorMessage, processing_time_ms: processingTime, updated_at: new Date().toISOString() }).eq("stripe_event_id", event.id);
    await errorFilter;

    // Return 500 so Stripe will retry the webhook
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
