import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { notifySlack } from "@/lib/slack";
import { sendBalanceCharged, sendBalanceFailed } from "@/lib/email/balance";
import { normalizeCurrency, formatMoney } from "@/lib/currency";

/**
 * E-1 (audit): the per-payment balance-charge logic, extracted verbatim from the
 * charge-balances cron so the cron (now an enqueuer) and the QStash worker run
 * IDENTICAL logic. The charge path is unchanged — C-1's atomic claim
 * (scheduled→processing) + the deterministic Stripe idempotency key make a
 * retried/duplicated delivery impossible to double-charge.
 *
 * Off-session charges can fail (expired card, insufficient funds, 3DS). Failed
 * payments are marked 'failed' with a reason — NOT auto-retried here; the
 * manager retries from the booking detail UI.
 */
export const MAX_ATTEMPTS = 3;

// The select used to load a balance payment with everything the charge needs.
export const BALANCE_PAYMENT_SELECT =
  "id, booking_id, amount, attempt_count, bookings!inner(booking_ref, stripe_customer_id, stripe_payment_method, paid, check_in, guests(name, email, language), rooms(property_id))";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BalancePaymentRow = any;

async function emailContext(
  supabase: SupabaseClient,
  booking: { check_in: string; guests: unknown; rooms: unknown },
) {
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

/** Charge one scheduled balance payment. Faithful copy of the cron's processPayment. */
export async function chargeBalancePayment(
  supabase: SupabaseClient,
  stripe: Stripe,
  payment: BalancePaymentRow,
): Promise<{ ok: boolean; error?: string }> {
  const nowIso = new Date().toISOString();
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
  // and a second pass mutually exclusive — exactly one caller charges.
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
             connect_account:stripe_connect_accounts(stripe_account_id, charges_enabled)`,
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
      chargeCurrency = normalizeCurrency(prop?.currency ?? propSettings.currency).toLowerCase();
    }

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
      {
        idempotencyKey: `balance-${payment.id}-${attemptNo}`,
        ...(stripeAccountId ? { stripeAccount: stripeAccountId } : {}),
      },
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
        const ctx = await emailContext(supabase, booking);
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
      const ctx = await emailContext(supabase, booking);
      if (ctx.guestEmail) {
        await sendBalanceFailed({ ...ctx, bookingRef: booking.booking_ref, amount: payment.amount, reason: stripeErr.code, currency: failCur });
      }
    } catch (emailErr) {
      console.error("[charge-balances] failure email send failed:", emailErr);
    }
    return { ok: false, error: `${booking.booking_ref}: ${stripeErr.code || stripeErr.message}` };
  }
}
