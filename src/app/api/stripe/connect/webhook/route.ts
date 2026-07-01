import { NextRequest, NextResponse, after } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordRefund, sumRecordedRefunds } from "@/lib/stripe/record-refund";
import { accountUpdatedPayloadSchema } from "@/lib/validations";
import { deriveOnboardingStatus } from "@/lib/stripe/connect";
import { sendHostPaymentModelEmail } from "@/lib/email/host-payment-model";
import { processCheckoutSession } from "@/lib/stripe/process-checkout-session";

// Stripe Connect events live on a separate webhook endpoint with its own
// signing secret — platform-level events (account.*, capability.*, person.*)
// come from a different event stream than per-charge events. We keep a
// dedicated secret so rotating one doesn't affect the other.
//
// Idempotency: shares the `stripe_webhook_logs` table with the main webhook.
// `stripe_event_id` is unique across the whole platform, so there's no
// collision risk between the two endpoints.

type RefundableCharge = {
  id?: string | null;
  payment_intent?: string | { id?: string } | null;
  amount_refunded?: number | null;
  amount?: number | null;
  refunds?: { data?: Array<{ id?: string }> } | null;
};

async function syncRefundedCharge(
  supabase: ReturnType<typeof createAdminClient>,
  charge: RefundableCharge
) {
  const paymentIntentId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent?.id;
  if (!paymentIntentId) return;

  const { data: payment } = await supabase
    .from("payments")
    .select("id, booking_id, amount")
    .eq("stripe_id", paymentIntentId)
    .in("status", ["completed", "partially_refunded"])
    .maybeSingle();

  if (!payment?.booking_id) return;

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

  // C-5: record the newly-refunded delta as a negative kind='refund' row.
  const alreadyRecorded = await sumRecordedRefunds(supabase, payment.booking_id);
  const delta = amountRefunded - alreadyRecorded;
  if (delta > 0.005) {
    const refundId =
      charge.refunds?.data?.[0]?.id ?? `charge_${charge.id}_${Math.round(amountRefunded * 100)}`;
    await recordRefund(supabase, { bookingId: payment.booking_id, refundId, amount: delta });
  }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

  if (!signature || !secret) {
    return NextResponse.json(
      { error: "Missing signature or Connect webhook secret" },
      { status: 400 }
    );
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    // Most common cause: STRIPE_CONNECT_WEBHOOK_SECRET rotated or endpoint URL changed —
    // the signing secret in Vercel env must match the Dashboard Connect endpoint's secret.
    console.error("[stripe/connect/webhook] Signature verification FAILED — check STRIPE_CONNECT_WEBHOOK_SECRET matches the Stripe Dashboard Connect endpoint:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // ─── Atomic idempotency: INSERT first; handle 23505 conflict ───
  // Matches the pattern used in the platform webhook to prevent TOCTOU races
  // where two concurrent deliveries of the same event both pass a SELECT check.
  const { error: insertErr } = await supabase.from("stripe_webhook_logs").insert({
    stripe_event_id: event.id,
    event_type: event.type,
    status: "processing",
  });
  if (insertErr) {
    if (insertErr.code === "23505") {
      const { data: existing } = await supabase
        .from("stripe_webhook_logs")
        .select("status")
        .eq("stripe_event_id", event.id)
        .maybeSingle();
      if (existing?.status === "success") {
        return NextResponse.json({ received: true, deduplicated: true });
      }
      // status "processing" → another instance is handling it; deduplicate
      if (existing?.status === "processing") {
        return NextResponse.json({ received: true, deduplicated: true });
      }
      // status "error" → fall through and retry
    } else {
      throw insertErr;
    }
  }

  try {
    switch (event.type) {
      /* ─── CONNECT ACCOUNT LIFECYCLE ─── */
      case "account.updated": {
        // Validate the payload against our schema — Stripe sends the full
        // Account object but we only persist the fields the schema defines.
        // Unknown-field drift is allowed; missing required fields aren't.
        const parsed = accountUpdatedPayloadSchema.safeParse(event.data.object);
        if (!parsed.success) {
          throw new Error(
            `account.updated payload shape unexpected: ${parsed.error.issues[0]?.message}`
          );
        }
        const account = parsed.data;

        const onboardingStatus = deriveOnboardingStatus({
          chargesEnabled: account.charges_enabled,
          payoutsEnabled: account.payouts_enabled,
          detailsSubmitted: account.details_submitted,
          disabledReason: account.requirements?.disabled_reason ?? null,
          currentlyDue: account.requirements?.currently_due ?? [],
          pastDue: account.requirements?.past_due ?? [],
        });

        // Single-row update on stripe_connect_accounts (T11 of host-account
        // refactor). Replaces the previous fan-out across properties — the
        // FK on properties means downstream readers see the new state via
        // join automatically.
        const { error: updateErr, count } = await supabase
          .from("stripe_connect_accounts")
          .update(
            {
              onboarding_status: onboardingStatus,
              charges_enabled: account.charges_enabled,
              payouts_enabled: account.payouts_enabled,
              country: account.country ?? undefined,
              business_type: account.business_type ?? undefined,
            },
            { count: "exact" }
          )
          .eq("stripe_account_id", account.id);
        if (updateErr) throw updateErr;

        if ((count ?? 0) === 0) {
          console.warn(
            `[stripe-connect webhook] account.updated for ${account.id} — no matching stripe_connect_accounts row. Ignoring.`
          );
        }

        // First-activation email: when the host's Connect account first becomes
        // chargeable, send the "how payments work" email exactly once. We use
        // a conditional update on settings.payment_model_email_sent as the
        // idempotency guard — if another delivery already sent it, the WHERE
        // clause excludes the row and we do nothing.
        if (account.charges_enabled) {
          const { data: claimed } = await supabase
            .rpc("claim_payment_model_email", { p_stripe_account_id: account.id })
            .single<{ owner_user_id: string | null; label: string | null }>();

          if (claimed?.owner_user_id) {
            after(async () => {
              try {
                const { data: ownerRes } = await supabase.auth.admin.getUserById(
                  claimed.owner_user_id!
                );
                const owner = ownerRes?.user;
                if (owner?.email) {
                  // Derive the host's preferred language. The Stripe Connect
                  // webhook fires outside any HTTP request context, so we read
                  // the host's own UI locale (user_metadata.locale, set at
                  // signup / Settings → Account) and fall back to their first
                  // property's settings.language. Note: there is NO
                  // `default_language` column on properties — the host language
                  // lives in `settings.language` (see /api/property/public).
                  const { data: firstProp } = await supabase
                    .from("properties")
                    .select("settings")
                    .eq("owner_user_id", claimed.owner_user_id!)
                    .order("created_at", { ascending: true })
                    .limit(1)
                    .maybeSingle();
                  const propLang = (firstProp?.settings as { language?: string } | null)?.language;

                  await sendHostPaymentModelEmail({
                    email: owner.email,
                    hostName:
                      (owner.user_metadata?.full_name as string | undefined) ||
                      (owner.user_metadata?.name as string | undefined),
                    propertyName: claimed.label || undefined,
                    language: (owner.user_metadata?.locale as string | undefined) ?? propLang ?? undefined,
                  });
                }
              } catch (emailErr) {
                console.error(
                  "[stripe-connect webhook] payment-model email failed:",
                  emailErr
                );
              }
            });
          }
        }
        break;
      }

      case "charge.refunded": {
        const stripeAccount = (event as { account?: string }).account;
        if (!stripeAccount) break;

        const { data: prop } = await supabase
          .from("properties")
          .select("id")
          .eq("stripe_account_id", stripeAccount)
          .maybeSingle();
        if (!prop?.id) break;

        await syncRefundedCharge(supabase, event.data.object as RefundableCharge);
        break;
      }

      case "charge.refund.updated": {
        const stripeAccount = (event as { account?: string }).account;
        if (!stripeAccount) break;

        const { data: prop } = await supabase
          .from("properties")
          .select("id")
          .eq("stripe_account_id", stripeAccount)
          .maybeSingle();
        if (!prop?.id) break;

        const refund = event.data.object as {
          charge?: string | { id?: string } | null;
        };
        const chargeId =
          typeof refund.charge === "string" ? refund.charge : refund.charge?.id;
        if (!chargeId) break;

        const charge = await stripe.charges.retrieve(
          chargeId,
          undefined,
          { stripeAccount }
        );
        await syncRefundedCharge(supabase, charge as RefundableCharge);
        break;
      }

      case "checkout.session.completed": {
        // Direct Charges: Stripe fires this on the connected account's event
        // stream. Without this handler, Direct Charges bookings would stay
        // `pending` forever because the platform webhook never sees the event.
        const stripeAccount = (event as { account?: string }).account;
        if (!stripeAccount) break;
        const session = event.data.object as Stripe.Checkout.Session;
        await processCheckoutSession(session, stripe, supabase, { stripeAccount });
        break;
      }

      case "checkout.session.expired": {
        const stripeAccount = (event as { account?: string }).account;
        if (!stripeAccount) break;
        const session = event.data.object as Stripe.Checkout.Session;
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

      // Future Connect events we might care about (account.application.*,
      // capability.updated, person.updated) fall through to the success log
      // without action. Adding them is additive — no schema change.
      default:
        break;
    }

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
    const processingTime = Date.now() - startTime;
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.error(
      `[stripe-connect webhook] error processing ${event.type} (${event.id}):`,
      err
    );

    await supabase
      .from("stripe_webhook_logs")
      .update({
        status: "error",
        error_message: errorMessage,
        processing_time_ms: processingTime,
        updated_at: new Date().toISOString(),
      })
      .eq("stripe_event_id", event.id);

    // 500 so Stripe retries — unless the error is a validation failure
    // (malformed payload), which would retry forever. The Zod throw above
    // surfaces as a generic Error here, so this remains a 500 for now; if
    // we see retry storms in the log we can split validation-error into
    // its own 200-with-logged-skip path.
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
