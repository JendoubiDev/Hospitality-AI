import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import { enqueue } from "@/lib/queue/qstash";
import { chargeableStatusFilter } from "@/lib/payments/charge-balance-payment";

/**
 * Daily cron — charge scheduled balance payments whose due_at has passed.
 * Configured in vercel.json: 09:00 UTC daily.
 *
 * E-1 (audit): this is now an ENQUEUER. It publishes one QStash job per due
 * payment to /api/queue/charge-balance (which runs the actual charge via the
 * shared chargeBalancePayment). Previously it charged inline in batches of 10 —
 * that hit Vercel's 300s wall at ~65 hosts. The fan-out removes that ceiling;
 * each payment gets its own bounded invocation. C-1's atomic claim +
 * idempotency key keep double-delivery safe.
 *
 * Off-session charges can fail (expired card, 3DS); failed payments are marked
 * 'failed' — NOT auto-retried here; the manager retries from the booking UI.
 */
export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const supabase = createAdminClient();

  // C·N-1: also pick up rows stuck in 'processing' past a plausible worker
  // lifetime — a crashed worker orphans its claim, and only this query can
  // put the row back in front of chargeBalancePayment (which reclaims it
  // with the same attempt number + Stripe idempotency key).
  const nowIso = new Date().toISOString();
  const { data: due, error: dueErr } = await supabase
    .from("payments")
    .select("id, status, last_attempt_at")
    .eq("kind", "balance")
    .or(chargeableStatusFilter())
    .lte("due_at", nowIso);

  if (dueErr) {
    Sentry.captureException(dueErr, { extra: { context: "cron/charge-balances:query", nowIso } });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const payments = due ?? [];
  const dayBucket = nowIso.slice(0, 10); // dedup enqueues within the day
  let enqueued = 0;
  for (const p of payments) {
    try {
      // A reclaim gets its own dedup id keyed on the stale attempt timestamp:
      // reusing the day bucket would let QStash swallow the reclaim message as
      // a duplicate of the original enqueue that produced the stuck row.
      const dedupId =
        p.status === "processing"
          ? `balance-reclaim-${p.id}-${p.last_attempt_at}`
          : `balance-${p.id}-${dayBucket}`;
      await enqueue(
        "/api/queue/charge-balance",
        { paymentId: p.id },
        { deduplicationId: dedupId },
      );
      enqueued++;
    } catch (e) {
      console.error("[charge-balances] enqueue failed for payment", p.id, e);
      Sentry.captureException(e, { extra: { context: "cron/charge-balances:enqueue", paymentId: p.id } });
    }
  }

  // E·N-1: total enqueue failure with work pending (unset QSTASH_TOKEN,
  // QStash outage) must be a non-2xx cron result, not a silent 200.
  if (enqueued === 0 && payments.length > 0) {
    Sentry.captureMessage("charge-balances: ALL enqueues failed — queue misconfigured or down", {
      level: "error",
      extra: { due: payments.length },
    });
    return NextResponse.json({ error: "All enqueues failed", due: payments.length }, { status: 500 });
  }
  return NextResponse.json({ due: payments.length, enqueued });
}
