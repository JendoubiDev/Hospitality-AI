import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { verifyQStash } from "@/lib/queue/qstash";
import { chargeBalancePayment, chargeableStatusFilter, BALANCE_PAYMENT_SELECT } from "@/lib/payments/charge-balance-payment";

export const maxDuration = 60;

/**
 * E-1: QStash worker — charges ONE scheduled balance payment. Enqueued by the
 * charge-balances cron (one message per due payment) so the fan-out isn't bound
 * by a single 300s invocation. Always returns 200 after recording the attempt:
 * the charge path already records success/failure terminally, and a declined
 * card must NOT be hammered by QStash retries — the daily cron + the manager's
 * manual retry are the retry mechanism. C-1's claim + idempotency key make a
 * duplicate delivery a no-op (never a double-charge).
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const valid = await verifyQStash(request, rawBody);
  if (!valid) {
    return NextResponse.json({ error: "Invalid or missing QStash signature" }, { status: 401 });
  }

  let paymentId: string;
  try {
    paymentId = (JSON.parse(rawBody) as { paymentId?: string }).paymentId ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  if (!paymentId) {
    return NextResponse.json({ error: "paymentId required" }, { status: 400 });
  }

  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const supabase = createAdminClient();
  // Re-fetch as still-chargeable — freshly scheduled, or a stale 'processing'
  // row from a crashed worker (C·N-1 reclaim; chargeBalancePayment reuses the
  // attempt's idempotency key so this can never double-charge). If it was
  // charged/cancelled between enqueue and delivery, there's nothing to do
  // (ack so QStash doesn't retry).
  const { data: payment } = await supabase
    .from("payments")
    .select(BALANCE_PAYMENT_SELECT)
    .eq("id", paymentId)
    .eq("kind", "balance")
    .or(chargeableStatusFilter())
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ ok: true, skipped: "not chargeable" });
  }

  try {
    const result = await chargeBalancePayment(supabase, stripe, payment);
    return NextResponse.json({ ok: result.ok, error: result.error });
  } catch (err) {
    // chargeBalancePayment records terminal states internally; an escape here is
    // an unexpected infra error. Capture + 200 (don't let QStash hammer a charge
    // path); the daily cron re-attempts scheduled rows.
    Sentry.captureException(err, { extra: { context: "queue/charge-balance", paymentId } });
    console.error("[queue/charge-balance]", paymentId, err);
    return NextResponse.json({ ok: false, error: "internal" });
  }
}
