import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { notifySlack } from "@/lib/slack";
import { sendBalanceCharged, sendBalanceFailed } from "@/lib/email/balance";
import { requireCronAuth } from "@/lib/cron-auth";
import { normalizeCurrency, formatMoney } from "@/lib/currency";

/**
 * Daily cron — charge any scheduled balance payments whose due_at has passed.
 * Configured in vercel.json: 09:00 UTC daily.
 *
 * Off-session charges may fail for many reasons (card expired, insufficient funds,
 * 3DS required, etc.). We mark failed payments as 'failed' with a reason and let
 * the manager handle them — no automatic retries here, the manager triggers
 * a retry from the booking detail UI.
 */

const MAX_ATTEMPTS = 3;

export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const stripeRaw = getStripe();
  if (!stripeRaw) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }
  const stripe = stripeRaw;

  const supabase = createAdminClient();

  // Find balance payments that are due and not yet processed.
  const nowIso = new Date().toISOString();
  const { data: due, error: dueErr } = await supabase
    .from("payments")
    .select("id, booking_id, amount, attempt_count, bookings!inner(booking_ref, stripe_customer_id, stripe_payment_method, paid, check_in, guests(name, email, language), rooms(property_id))")
    .eq("kind", "balance")
    .eq("status", "scheduled")
    .lte("due_at", nowIso);

  if (dueErr) {
    Sentry.captureException(dueErr, { extra: { context: "cron/charge-balances:query", nowIso } });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  let charged = 0;
  let failed = 0;
  const errors: string[] = [];

  // Helper to look up property name + guest details for emails
  async function emailContext(booking: { check_in: string; guests: unknown; rooms: unknown }) {
    const guest = Array.isArray(booking.guests)
      ? (booking.guests as Array<{ name?: string; email?: string; language?: string | null }>)[0]
      : (booking.guests as { name?: string; email?: string; language?: string | null } | null);
    const room = Array.isArray(booking.rooms) ? (booking.rooms as Array<{ property_id?: string }>)[0] : (booking.rooms as { property_id?: string } | null);
    let propertyName = "the property";
    if (room?.property_id) {
      const { data: prop } = await supabase.from("properties").select("name").eq("id", room.property_id).single();
      if (prop?.name) propertyName = prop.name;
    }
    return {
      guestName: guest?.name || "Guest",
      guestEmail: guest?.email || "",
      propertyName,
      checkIn: booking.check_in,
      language: guest?.language,
    };
  }

  // Process in parallel batches of 10 (Stripe rate limit: 100 req/s).
  // Sequential processing hit Vercel's 300s limit at ~65 hosts.
  const BATCH_SIZE = 10;
  const allPayments = due ?? [];

  async function processPayment(payment: typeof allPayments[number]): Promise<{ ok: boolean; error?: string }> {
    const booking = Array.isArray(payment.bookings) ? payment.bookings[0] : payment.bookings;
    if (!booking?.stripe_customer_id || !booking.stripe_payment_method) {
      await supabase
        .from("payments")
        .update({
          status: "failed",
          failure_reason: "missing_customer_or_payment_method",
          last_attempt_at: nowIso,
          attempt_count: (payment.attempt_count || 0) + 1,
        })
        .eq("id", payment.id);
      return { ok: false, error: `${booking?.booking_ref}: no saved payment method` };
    }

    if ((payment.attempt_count || 0) >= MAX_ATTEMPTS) {
      // Already exhausted retries — skip without bumping either counter.
      return { ok: false };
    }

    // C-1 (audit): claim the row BEFORE charging. A conditional UPDATE that only
    // succeeds while the row is still 'scheduled' makes the cron-vs-manual race
    // and a second cron pass mutually exclusive — exactly one caller charges.
    // Without this, a charge that succeeds but whose post-update is lost (DB blip
    // or a 300s function kill mid-batch) leaves the row 'scheduled' → next run
    // re-charges the guest. This is the load-bearing fix (Stripe idempotency keys
    // expire in 24h but the cron is daily).
    const attemptNo = (payment.attempt_count || 0) + 1;
    const { data: claimed } = await supabase
      .from("payments")
      .update({ status: "processing", last_attempt_at: nowIso, attempt_count: attemptNo })
      .eq("id", payment.id)
      .eq("status", "scheduled")
      .select("id")
      .maybeSingle();
    if (!claimed) {
      // Someone else (manual button, or a prior pass) already claimed it.
      return { ok: false };
    }

    let chargeCurrency = "eur";
    try {
      // Resolve connected account and property currency for Direct Charges.
      // Currency must come from the property — CHF deposits must be charged in CHF.
      // T16 host-account refactor: connected account comes from the FK-joined
      // stripe_connect_accounts row, not the deprecated property columns.
      let stripeAccountId: string | undefined;
      const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
      if (room?.property_id) {
        type PropWithAccount = {
          currency?: string | null;
          settings: unknown;
          connect_account?:
            | { stripe_account_id: string | null; charges_enabled: boolean | null }
            | { stripe_account_id: string | null; charges_enabled: boolean | null }[]
            | null;
        };
        const { data: propRaw } = await supabase
          .from("properties")
          .select(
            `currency,
             settings,
             connect_account:stripe_connect_accounts(stripe_account_id, charges_enabled)`
          )
          .eq("id", room.property_id)
          .single();
        const prop = propRaw as PropWithAccount | null;
        const connectAccount = Array.isArray(prop?.connect_account)
          ? prop?.connect_account[0]
          : prop?.connect_account;
        if (connectAccount?.charges_enabled && connectAccount.stripe_account_id) {
          stripeAccountId = connectAccount.stripe_account_id;
        }
        const propSettings = (prop?.settings || {}) as Record<string, unknown>;
        // properties.currency (migration 099) is the source of truth; legacy
        // settings.currency kept as fallback for rows predating the backfill.
        chargeCurrency = normalizeCurrency(prop?.currency ?? propSettings.currency).toLowerCase();
      }

      // For Direct Charges, the PaymentIntent must be created on the connected
      // account (via stripeAccount option). Using on_behalf_of on the platform
      // account is a different model and would fail with "No such customer" for
      // customers that were created on the connected account.
      const intent = await stripe.paymentIntents.create(
        {
          amount: Math.round(payment.amount * 100),
          currency: chargeCurrency,
          customer: booking.stripe_customer_id,
          payment_method: booking.stripe_payment_method,
          off_session: true,
          confirm: true,
          metadata: {
            booking_ref: booking.booking_ref,
            payment_kind: "balance",
          },
        },
        // C-1: deterministic idempotency key guards intra-24h retries (the row
        // claim guards the cross-day case). Keyed by payment + attempt so a fresh
        // retry is allowed but a same-attempt replay is deduped by Stripe.
        {
          idempotencyKey: `balance-${payment.id}-${attemptNo}`,
          ...(stripeAccountId ? { stripeAccount: stripeAccountId } : {}),
        }
      );

      if (intent.status === "succeeded") {
        await supabase
          .from("payments")
          .update({
            status: "completed",
            stripe_id: intent.id,
            last_attempt_at: nowIso,
            attempt_count: (payment.attempt_count || 0) + 1,
          })
          .eq("id", payment.id);

        await supabase
          .from("bookings")
          .update({ paid: (booking.paid || 0) + payment.amount })
          .eq("id", payment.booking_id);

        const paymentCur = normalizeCurrency(chargeCurrency);
        notifySlack(`Balance charged: ${formatMoney(payment.amount, paymentCur, { decimals: 2 })} for booking ${booking.booking_ref}`, "payment");

        try {
          const ctx = await emailContext(booking);
          if (ctx.guestEmail) {
            await sendBalanceCharged({ ...ctx, bookingRef: booking.booking_ref, amount: payment.amount, currency: paymentCur });
          }
        } catch (emailErr) {
          console.error("[charge-balances] email send failed:", emailErr);
        }
        return { ok: true };
      } else {
        // requires_action / requires_confirmation — needs guest interaction (3DS)
        await supabase
          .from("payments")
          .update({
            status: "failed",
            failure_reason: `stripe_status_${intent.status}`,
            last_attempt_at: nowIso,
            attempt_count: (payment.attempt_count || 0) + 1,
          })
          .eq("id", payment.id);
        return { ok: false, error: `${booking.booking_ref}: requires customer action (${intent.status})` };
      }
    } catch (err) {
      const stripeErr = err as { code?: string; message?: string };
      await supabase
        .from("payments")
        .update({
          status: "failed",
          failure_reason: stripeErr.code || "unknown_error",
          last_attempt_at: nowIso,
          attempt_count: (payment.attempt_count || 0) + 1,
        })
        .eq("id", payment.id);
      notifySlack(`Balance charge FAILED for ${booking.booking_ref}: ${stripeErr.code || "error"}`, "payment");

      try {
        const failCur = normalizeCurrency(chargeCurrency);
        const ctx = await emailContext(booking);
        if (ctx.guestEmail) {
          await sendBalanceFailed({ ...ctx, bookingRef: booking.booking_ref, amount: payment.amount, reason: stripeErr.code, currency: failCur });
        }
      } catch (emailErr) {
        console.error("[charge-balances] failure email send failed:", emailErr);
      }
      return { ok: false, error: `${booking.booking_ref}: ${stripeErr.code || stripeErr.message}` };
    }
  }

  for (let i = 0; i < allPayments.length; i += BATCH_SIZE) {
    const batch = allPayments.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map(processPayment));
    for (const result of results) {
      if (result.status === "fulfilled") {
        if (result.value.ok) {
          charged++;
        } else if (result.value.error) {
          failed++;
          errors.push(result.value.error);
        }
      } else {
        failed++;
        errors.push(String(result.reason));
      }
    }
  }

  return NextResponse.json({
    processed: allPayments.length,
    charged,
    failed,
    errors,
  });
}
