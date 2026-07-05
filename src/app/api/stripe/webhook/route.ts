import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";
import { processCheckoutSession } from "@/lib/stripe/process-checkout-session";
import { recordRefund, sumRecordedRefunds } from "@/lib/stripe/record-refund";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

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

  const supabase = createAdminClient();

  async function ownerProperties(userId: string) {
    const { data: byOwner, error: ownerErr } = await supabase
      .from("properties")
      .select("id, settings")
      .eq("owner_user_id", userId);
    if (ownerErr) throw ownerErr;

    const { data: bySettings, error: settingsErr } = await supabase
      .from("properties")
      .select("id, settings")
      .contains("settings", { owner_user_id: userId });
    if (settingsErr) throw settingsErr;

    const merged = new Map<string, { id: string; settings: Record<string, unknown> | null }>();
    for (const property of [...(byOwner ?? []), ...(bySettings ?? [])]) {
      merged.set(property.id, {
        id: property.id,
        settings: (property.settings as Record<string, unknown> | null) ?? null,
      });
    }
    return [...merged.values()];
  }

  async function updateOwnerSubscriptionState(
    userId: string,
    settingsPatch: Record<string, unknown>,
    columnPatch: Record<string, unknown> = {}
  ) {
    const properties = await ownerProperties(userId);
    if (properties.length === 0) {
      console.warn(`[Stripe Webhook] No property found for subscription owner ${userId}`);
      return;
    }

    for (const property of properties) {
      const currentSettings = property.settings || {};
      const { error: updateErr } = await supabase
        .from("properties")
        .update({
          ...columnPatch,
          settings: {
            ...currentSettings,
            ...settingsPatch,
          },
        })
        .eq("id", property.id);
      if (updateErr) throw updateErr;
    }
  }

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
        .select("id, status, updated_at, created_at")
        .eq("stripe_event_id", event.id)
        .single();

      if (existingLog?.status === "success") {
        return NextResponse.json({ received: true, deduplicated: true });
      }

      // C-6 (audit): a 'processing' row is normally an in-flight duplicate, but
      // if the original handler crashed/OOM'd/timed out between the insert and
      // the final status update, the row is stuck 'processing' forever — every
      // Stripe retry then dedups to 200 and Stripe stops retrying, permanently
      // dropping the event (e.g. a paid booking left 'pending'). A row older
      // than the function's max duration cannot still be running, so treat it as
      // stale: reclaim + reprocess (and alert).
      const STALE_PROCESSING_MS = 5 * 60 * 1000; // > Vercel function max duration
      const stampedAt = existingLog?.updated_at ?? existingLog?.created_at;
      const isStale = stampedAt
        ? Date.now() - new Date(stampedAt as string).getTime() > STALE_PROCESSING_MS
        : true;

      if (existingLog?.status === "processing" && !isStale) {
        // Genuinely in-flight in another instance — let it finish.
        return NextResponse.json({ received: true, deduplicated: true });
      }

      if (existingLog) {
        // "error", or a STALE "processing" (crashed handler) — reclaim + reprocess.
        if (existingLog.status === "processing") {
          Sentry.captureMessage(
            `Reclaimed stale stripe_webhook_logs 'processing' row (${event.type})`,
            { level: "warning", extra: { event_id: event.id, stamped_at: stampedAt } }
          );
        }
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
        const session = event.data.object as Stripe.Checkout.Session;

        // Booking payment + payment record + notifications + deferred email/PDF
        await processCheckoutSession(session, stripe, supabase, {});

        // Subscription checkout — store customer ID and plan.
        // This path is platform-only (Connect sessions never carry plan+user_id
        // metadata), so we keep it here where updateOwnerSubscriptionState is
        // available as a closure.
        const plan = session.metadata?.plan;
        const userId = session.metadata?.user_id;
        const billingModel = session.metadata?.billing_model ?? "legacy";
        if (plan && userId && session.subscription) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
          const customerId = subscription.customer as string;

          await withRetry(async () => {
            await updateOwnerSubscriptionState(
              userId,
              {
                plan,
                billing_model: billingModel,
                stripe_customer_id: customerId,
                stripe_subscription_id: subscription.id,
              },
              { plan, billing_model: billingModel, stripe_customer_id: customerId }
            );
          });

          notifySlack(`New subscription: ${plan} plan (${billingModel}) by user ${userId}`, "payment");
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
        // Resolve owner via stripe_customer_id (immutable DB FK) rather than
        // metadata.user_id (mutable from Stripe Dashboard — security hardening).
        const customerId = subscription.customer as string;
        const { data: ownerRow } = await supabase
          .from("properties")
          .select("owner_user_id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();
        const userId = (ownerRow?.owner_user_id as string | null) ?? subscription.metadata?.user_id;
        const plan = subscription.metadata?.plan;
        const billingModel = subscription.metadata?.billing_model ?? "legacy";
        const effectivePlan = subscription.status === "active" ? plan : "free";
        // cancel_at_period_end=true means the user cancelled but keeps access until period end
        const cancelAtPeriodEnd = subscription.cancel_at_period_end ?? false;
        const cancelAt = subscription.cancel_at
          ? new Date(subscription.cancel_at * 1000).toISOString()
          : null;

        if (userId && plan) {
          await withRetry(async () => {
            await updateOwnerSubscriptionState(
              userId,
              {
                plan: effectivePlan,
                billing_model: billingModel,
                stripe_cancel_at_period_end: cancelAtPeriodEnd,
                stripe_cancel_at: cancelAt,
              },
              { plan: effectivePlan, billing_model: billingModel }
            );
          });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        // Same customer_id-first resolution as subscription.updated.
        const customerId = subscription.customer as string;
        const { data: ownerRow } = await supabase
          .from("properties")
          .select("owner_user_id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();
        const userId = (ownerRow?.owner_user_id as string | null) ?? subscription.metadata?.user_id;

        if (userId) {
          await withRetry(async () => {
            await updateOwnerSubscriptionState(
              userId,
              {
                plan: "free",
                stripe_subscription_id: null,
              },
              { plan: "free" }
            );
          });
        }
        break;
      }

      /* ─── CHARGE EVENTS ─── */
      case "charge.refunded": {
        // A refund was issued (possibly outside our own /api/stripe/refund route, e.g. via Stripe Dashboard).
        // Sync the booking's paid amount to match what Stripe actually holds.
        const charge = event.data.object as {
          id?: string;
          payment_intent?: string;
          amount_refunded?: number;
          amount?: number;
          refunds?: { data?: Array<{ id?: string }> };
        };
        if (charge.payment_intent) {
          const { data: payment } = await supabase
            .from("payments")
            .select("id, booking_id, amount")
            .eq("stripe_id", charge.payment_intent as string)
            // C-5: include partially_refunded so a SECOND partial refund still
            // finds the original row (the block below flips it after the first).
            .in("status", ["completed", "partially_refunded"])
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

            // C-5: record the newly-refunded delta (cumulative amount_refunded
            // minus what we've already logged) as a negative kind='refund' row.
            const alreadyRecorded = await sumRecordedRefunds(supabase, payment.booking_id);
            const delta = amountRefunded - alreadyRecorded;
            if (delta > 0.005) {
              const refundId =
                charge.refunds?.data?.[0]?.id ??
                `charge_${charge.id}_${Math.round(amountRefunded * 100)}`;
              await recordRefund(supabase, {
                bookingId: payment.booking_id,
                refundId,
                amount: delta,
              });
            }
          }
        }
        break;
      }

      case "charge.dispute.created": {
        const dispute = event.data.object as { payment_intent?: string; amount?: number; currency?: string; reason?: string; id?: string };
        const disputeCur = normalizeCurrency(dispute.currency?.toUpperCase());
        console.error(
          `[Stripe Webhook] DISPUTE CREATED: ${dispute.id} | PI: ${dispute.payment_intent} | amount: ${(dispute.amount ?? 0) / 100} | reason: ${dispute.reason}`
        );
        notifySlack(
          `⚠️ Chargeback dispute created: ${dispute.id} | ${formatMoney((dispute.amount ?? 0) / 100, disputeCur, { decimals: 2 })} | reason: ${dispute.reason}`,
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
    Sentry.captureException(err, { extra: { event_id: event.id, event_type: event.type } });

    const errorFilter = logId
      ? supabase.from("stripe_webhook_logs").update({ status: "error", error_message: errorMessage, processing_time_ms: processingTime, updated_at: new Date().toISOString() }).eq("id", logId)
      : supabase.from("stripe_webhook_logs").update({ status: "error", error_message: errorMessage, processing_time_ms: processingTime, updated_at: new Date().toISOString() }).eq("stripe_event_id", event.id);
    await errorFilter;

    // Return 500 so Stripe will retry the webhook
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
