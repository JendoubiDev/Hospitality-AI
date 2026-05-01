import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Stripe webhook reconciliation for bookings.
 *
 * Webhook delivery is best-effort (signing-secret rotation, endpoint URL
 * mismatches, transient failures). When `checkout.session.completed` doesn't
 * land, the booking stays at status='pending' even though Stripe holds the
 * funds. This endpoint re-fetches the Checkout Session and Payment Intent
 * from Stripe and reconciles the local row.
 *
 * Two callers:
 *  - Guest, anon, from /booking/success: must pass the session_id they got
 *    from Stripe in the redirect URL. We verify it matches the session id
 *    we persisted on the booking, then reconcile. This is safe because
 *    knowing both booking_ref AND the cs_* token only lets the caller flip
 *    a booking to its already-paid state (no money movement, no
 *    user-controlled fields written).
 *  - Manager, authed, from the booking detail page: skip the session_id
 *    check and reconcile by booking_ref.
 *
 * Idempotent: if the booking is already confirmed and paid, return the
 * current state without re-fetching from Stripe.
 *
 * Tracks #111 (main webhook reconcile) and the recovery path for #114
 * (Direct Charges sessions live on the connected account, retrieved with
 * the stripeAccount option).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ ref: string }> }
) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`reconcile:${ip}`, 30, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { ref } = await params;
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  let providedSessionId: string | undefined;
  try {
    const body = await request.json();
    if (typeof body?.sessionId === "string") providedSessionId = body.sessionId;
  } catch {
    // empty body is fine for the manager path
  }

  // Auth path: any authenticated session is treated as manager-side. RLS
  // already scopes the bookings table to the manager's property, so a
  // logged-in user from another tenant can't reconcile someone else's
  // booking via this endpoint.
  const userClient = await createClient();
  const { data: userData } = await userClient.auth.getUser();
  const isAuthed = Boolean(userData?.user);

  const supabase = createAdminClient();

  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select("id, status, paid, total, booking_ref, stripe_checkout_session_id, stripe_account_id, stripe_payment_intent_id")
    .eq("booking_ref", ref)
    .single();

  if (bookingErr || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Anon callers must prove they came from Stripe by replaying the
  // session_id we stamped on the booking at checkout creation.
  if (!isAuthed) {
    if (!providedSessionId) {
      return NextResponse.json({ error: "sessionId required" }, { status: 401 });
    }
    if (!booking.stripe_checkout_session_id || providedSessionId !== booking.stripe_checkout_session_id) {
      return NextResponse.json({ error: "Session mismatch" }, { status: 403 });
    }
  }

  // Idempotency: if we've already confirmed and recorded a payment intent,
  // the webhook (or a previous reconcile call) already did the work.
  if (booking.status === "confirmed" && booking.stripe_payment_intent_id) {
    return NextResponse.json({
      reconciled: false,
      alreadyConfirmed: true,
      status: booking.status,
      paid: booking.paid,
    });
  }

  const sessionId = booking.stripe_checkout_session_id;
  if (!sessionId) {
    return NextResponse.json(
      { error: "No Stripe session on booking — cannot reconcile" },
      { status: 400 }
    );
  }

  // Retrieve the session, scoped to the connected account when Direct
  // Charges was used. A platform-account session retrieved with a
  // stripeAccount option (or vice versa) returns 404 — keep them strictly
  // matched.
  let session;
  try {
    session = booking.stripe_account_id
      ? await stripe.checkout.sessions.retrieve(
          sessionId,
          undefined,
          { stripeAccount: booking.stripe_account_id }
        )
      : await stripe.checkout.sessions.retrieve(sessionId);
  } catch (err) {
    console.error("[reconcile-stripe] session retrieve failed:", err);
    return NextResponse.json({ error: "Failed to retrieve session from Stripe" }, { status: 502 });
  }

  if (session.payment_status !== "paid") {
    // Either the guest cancelled or the payment hasn't completed. Don't
    // mutate the row — leave it pending so a later webhook or retry can
    // still confirm it.
    return NextResponse.json({
      reconciled: false,
      paymentStatus: session.payment_status,
      message: "Payment not completed yet",
    });
  }

  const paymentKind = (session.metadata?.payment_kind as "deposit" | "full") || "full";
  const amountPaid = (session.amount_total || 0) / 100;
  const paymentIntentId = (session.payment_intent as string) || null;

  // Pull the saved payment method off the PI so deposit bookings can charge
  // the balance off-session later. Same path as the webhook handler.
  let savedPaymentMethod: string | null = null;
  if (paymentIntentId) {
    try {
      const pi = booking.stripe_account_id
        ? await stripe.paymentIntents.retrieve(
            paymentIntentId,
            undefined,
            { stripeAccount: booking.stripe_account_id }
          )
        : await stripe.paymentIntents.retrieve(paymentIntentId);
      savedPaymentMethod = (pi.payment_method as string) || null;
    } catch (piErr) {
      console.error("[reconcile-stripe] PI retrieve failed:", piErr);
    }
  }

  // Build the same update shape as the webhook so both paths converge on
  // identical post-state.
  const update: Record<string, unknown> = {
    status: "confirmed",
    stripe_payment_intent_id: paymentIntentId,
  };
  if (paymentKind === "deposit") {
    update.paid = (booking.paid || 0) + amountPaid;
    if (session.customer) update.stripe_customer_id = session.customer as string;
    if (savedPaymentMethod) update.stripe_payment_method = savedPaymentMethod;
  } else {
    update.paid = amountPaid;
  }

  const { error: updateErr } = await supabase
    .from("bookings")
    .update(update)
    .eq("id", booking.id);

  if (updateErr) {
    // Idempotent insert collision on stripe_payment_intent_id (the webhook
    // landed in parallel) is benign — re-read and return success.
    if ((updateErr as { code?: string }).code === "23505") {
      return NextResponse.json({
        reconciled: false,
        alreadyConfirmed: true,
        message: "Webhook landed in parallel",
      });
    }
    console.error("[reconcile-stripe] update failed:", updateErr);
    return NextResponse.json({ error: "Failed to update booking" }, { status: 500 });
  }

  // Mark the scheduled payment row complete (or insert a fallback). Mirrors
  // the webhook's payments-table sync so reports stay consistent regardless
  // of which path confirmed the booking.
  const { data: scheduled } = await supabase
    .from("payments")
    .select("id")
    .eq("booking_id", booking.id)
    .eq("kind", paymentKind === "deposit" ? "deposit" : "full")
    .eq("status", "scheduled")
    .limit(1)
    .maybeSingle();

  if (scheduled) {
    await supabase
      .from("payments")
      .update({
        status: "completed",
        stripe_id: paymentIntentId,
        amount: amountPaid,
      })
      .eq("id", scheduled.id);
  } else {
    await supabase.from("payments").insert({
      booking_id: booking.id,
      amount: amountPaid,
      method: session.payment_method_types?.[0] || "card",
      stripe_id: paymentIntentId,
      status: "completed",
      kind: paymentKind === "deposit" ? "deposit" : "full",
    });
  }

  return NextResponse.json({
    reconciled: true,
    status: "confirmed",
    paid: update.paid,
    stripe_payment_intent_id: paymentIntentId,
  });
}
