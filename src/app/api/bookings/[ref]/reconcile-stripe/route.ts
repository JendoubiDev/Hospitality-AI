import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

/**
 * Stripe webhook reconciliation for bookings.
 *
 * Webhook delivery is best-effort (signing-secret rotation, endpoint URL
 * mismatches, transient failures). When `checkout.session.completed` or
 * `charge.refunded` don't land, the booking diverges from Stripe truth.
 * This endpoint re-fetches the Checkout Session, Payment Intent, and
 * Refunds from Stripe and reconciles the local row.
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
 * Idempotent on both paths:
 *  - Confirmed-state path: if the booking is already confirmed AND no new
 *    refunds exist on Stripe vs DB, returns alreadyConfirmed without writes.
 *  - Refund path: payments rows for refunds are keyed on stripe_id, so
 *    re-applying the same refund is a no-op.
 *
 * Tracks #111 (main webhook reconcile), #114 (Direct Charges Connect-context
 * recovery), and the refund-side gap noticed during the 2 May smoke test
 * (charge.refunded events from Direct Charges land on the Connect webhook,
 * which only handles account.updated — refunds never sync via webhook).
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

  // Auth path: manager-side callers may omit session_id, but they still need
  // explicit property membership because this route uses the admin client below.
  const userClient = await createClient();
  const { data: userData } = await userClient.auth.getUser();
  const isAuthed = Boolean(userData?.user);

  const supabase = createAdminClient();

  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select("id, status, paid, total, booking_ref, stripe_checkout_session_id, stripe_account_id, stripe_payment_intent_id, rooms(property_id)")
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
  } else {
    const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
    // Use getOwnedPropertyIds (not getPropertyId) so multi-property hosts
    // can reconcile bookings on any of their properties, not just the
    // cookie-active one. Fixes the same class of bug as #228.
    let ownedIds: string[];
    try {
      ownedIds = await getOwnedPropertyIds(userData.user!.id);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    if (!room?.property_id || !ownedIds.includes(room.property_id)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
  }

  const sessionId = booking.stripe_checkout_session_id;
  if (!sessionId) {
    return NextResponse.json(
      { error: "No Stripe session on booking — cannot reconcile" },
      { status: 400 }
    );
  }

  // Track whether the booking was already confirmed when we entered. We no
  // longer early-return on this — even confirmed bookings may have un-synced
  // refunds (Direct Charges refund events don't land on our webhooks).
  const alreadyConfirmed =
    booking.status === "confirmed" && Boolean(booking.stripe_payment_intent_id);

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
  const sessionAmountTotal = (session.amount_total || 0) / 100;
  const paymentIntentId =
    (session.payment_intent as string) || booking.stripe_payment_intent_id || null;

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

  // ─── REFUNDS: pull current refund state from Stripe ────────────────────
  // Direct Charges refund events fire on the connected account context; our
  // Connect webhook doesn't handle charge.refunded yet, so the only path
  // that catches a manual Dashboard refund is this reconcile call.
  type RefundRow = { id: string; amount: number; created: number };
  let refunds: RefundRow[] = [];
  if (paymentIntentId) {
    try {
      const refundList = booking.stripe_account_id
        ? await stripe.refunds.list(
            { payment_intent: paymentIntentId, limit: 100 },
            { stripeAccount: booking.stripe_account_id }
          )
        : await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 });
      refunds = refundList.data
        .filter((r) => r.status === "succeeded")
        .map((r) => ({ id: r.id, amount: r.amount / 100, created: r.created }));
    } catch (refundErr) {
      // Don't fail the whole reconcile if refund list fails — log and continue
      // with session-state reconciliation only.
      console.error("[reconcile-stripe] refunds.list failed:", refundErr);
    }
  }

  // C·N-2: whether THIS session's payment has already been recorded. If
  // reconcile runs before the webhook (webhook lost, or racing it), there is
  // no prior deposit on the row yet — `booking.paid` is still 0, so
  // subtracting refunds from it would leave `paid` permanently at 0 even
  // though the deposit just succeeded. Only treat `booking.paid` as a valid
  // base once this PI is already reflected in the payments ledger; otherwise
  // credit the session amount for the first time.
  const completedKind = paymentKind === "deposit" ? "deposit" : "full";
  let existingPiRow: { id: string; status: string } | null = null;
  if (paymentIntentId) {
    const { data } = await supabase
      .from("payments")
      .select("id, status")
      .eq("booking_id", booking.id)
      .eq("stripe_id", paymentIntentId)
      .eq("kind", completedKind)
      .limit(1)
      .maybeSingle();
    existingPiRow = data;
  }

  const totalRefunded = refunds.reduce((sum, r) => sum + r.amount, 0);
  const expectedPaid =
    paymentKind === "deposit"
      ? existingPiRow
        ? Math.max(0, (booking.paid || 0) - totalRefunded) // already recorded: just reflect refunds
        : Math.max(0, sessionAmountTotal - totalRefunded) // first confirmation: credit the deposit
      : Math.max(0, sessionAmountTotal - totalRefunded);

  // ─── BOOKING UPDATE ────────────────────────────────────────────────────
  // Skip the booking-row update entirely if the row is already in the
  // correct state — confirmed, has the PI, paid matches expected.
  const needsBookingUpdate =
    !alreadyConfirmed || Math.abs((Number(booking.paid) || 0) - expectedPaid) > 0.001;

  if (needsBookingUpdate) {
    const update: Record<string, unknown> = {
      status: "confirmed",
      stripe_payment_intent_id: paymentIntentId,
      paid: expectedPaid,
    };
    if (paymentKind === "deposit") {
      if (session.customer) update.stripe_customer_id = session.customer as string;
      if (savedPaymentMethod) update.stripe_payment_method = savedPaymentMethod;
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
  }

  // ─── PAYMENTS TABLE: idempotent sync ──────────────────────────────────
  // Always look up by stripe_id first — if a row for this PI already exists
  // (regardless of alreadyConfirmed flag), don't duplicate. Covers the case
  // where a previous reconcile completed a scheduled row, the booking was
  // forced back to pending out-of-band (e.g. SQL test), and reconcile is
  // run again. Without this check the second run inserts a duplicate full
  // row because the scheduled lookup returns nothing the second time.
  // (existingPiRow was already looked up above, for the C·N-2 expectedPaid fix.)
  if (paymentIntentId) {
    if (existingPiRow) {
      // Row already represents this PI — make sure it's marked completed.
      if (existingPiRow.status !== "completed") {
        await supabase
          .from("payments")
          .update({ status: "completed", amount: sessionAmountTotal })
          .eq("id", existingPiRow.id);
      }
    } else {
      // No row for this PI yet — promote a scheduled row, or insert fresh.
      const { data: scheduled } = await supabase
        .from("payments")
        .select("id")
        .eq("booking_id", booking.id)
        .eq("kind", completedKind)
        .eq("status", "scheduled")
        .limit(1)
        .maybeSingle();

      // #463: a truly-simultaneous webhook can pass the same "no row for
      // this PI yet" lookup and commit first — then our write hits the
      // stripe_id unique index (23505). That means the desired row already
      // exists, so it's benign; any other write failure was previously
      // swallowed silently and should at least be logged.
      if (scheduled) {
        const { error: promoteErr } = await supabase
          .from("payments")
          .update({
            status: "completed",
            stripe_id: paymentIntentId,
            amount: sessionAmountTotal,
          })
          .eq("id", scheduled.id);
        if (promoteErr && (promoteErr as { code?: string }).code !== "23505") {
          console.error("[reconcile-stripe] scheduled-row promote failed:", promoteErr);
        }
      } else {
        const { error: insertErr } = await supabase.from("payments").insert({
          booking_id: booking.id,
          amount: sessionAmountTotal,
          method: session.payment_method_types?.[0] || "card",
          stripe_id: paymentIntentId,
          status: "completed",
          kind: completedKind,
        });
        if (insertErr && (insertErr as { code?: string }).code !== "23505") {
          console.error("[reconcile-stripe] payment insert failed:", insertErr);
        }
      }
    }
  }

  // ─── PAYMENTS TABLE: insert refund rows ────────────────────────────────
  // Idempotent via stripe_id uniqueness — only insert refunds we haven't
  // recorded yet. Done after the bookings update so reports always reflect
  // the latest paid amount.
  let refundsInserted = 0;
  if (refunds.length > 0) {
    const { data: existingRefundRows } = await supabase
      .from("payments")
      .select("stripe_id")
      .eq("booking_id", booking.id)
      .eq("kind", "refund");
    const existingRefundIds = new Set(
      (existingRefundRows || []).map((r) => r.stripe_id).filter(Boolean) as string[]
    );

    for (const r of refunds) {
      if (existingRefundIds.has(r.id)) continue;
      const { error: insertErr } = await supabase.from("payments").insert({
        booking_id: booking.id,
        amount: -r.amount, // store as negative so SUM(amount) = net paid
        method: "refund",
        stripe_id: r.id,
        status: "completed",
        kind: "refund",
      });
      if (insertErr) {
        console.error("[reconcile-stripe] refund insert failed:", r.id, insertErr);
      } else {
        refundsInserted++;
      }
    }
  }

  return NextResponse.json({
    reconciled: needsBookingUpdate || refundsInserted > 0,
    status: "confirmed",
    paid: expectedPaid,
    total_refunded: totalRefunded,
    refunds_synced: refundsInserted,
    stripe_payment_intent_id: paymentIntentId,
  });
}
