import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";
import { requireCronAuth } from "@/lib/cron-auth";
import { getStripe } from "@/lib/stripe";

/**
 * Daily cron — cancel pending bookings that are stuck waiting for something:
 *   1. Bank transfer that never arrived (payment_due_at passed)
 *   2. Email verification that was never completed within 6h of booking
 *
 * Configured in vercel.json: 07:00 UTC daily.
 */

const EMAIL_VERIFICATION_WINDOW_HOURS = 6;
// Stripe Checkout sessions expire after 24h; a pending booking still holding a
// session id past that can never be paid through it again (C-8).
const ABANDONED_CHECKOUT_TTL_HOURS = 24;

export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const supabase = createAdminClient();
  const nowIso = new Date().toISOString();

  // 1. Expired bank transfers
  const { data: transferExpired } = await supabase
    .from("bookings")
    .select("id, booking_ref")
    .eq("status", "pending")
    .eq("pending_payment_method", "bank_transfer")
    .lte("payment_due_at", nowIso);

  let cancelledTransfers = 0;
  for (const b of transferExpired || []) {
    const { error: updateErr } = await supabase
      .from("bookings")
      .update({ status: "cancelled", pending_payment_method: null, payment_due_at: null })
      .eq("id", b.id);
    if (!updateErr) {
      cancelledTransfers++;
      notifySlack(`Auto-cancelled: #${b.booking_ref} (bank transfer deadline expired)`, "booking");
    }
  }

  // 2. Expired email verifications — pending bookings older than 6h with an
  // email_verifications row that was never confirmed.
  const cutoffIso = new Date(Date.now() - EMAIL_VERIFICATION_WINDOW_HOURS * 3600 * 1000).toISOString();

  const { data: unverified } = await supabase
    .from("email_verifications")
    .select("id, booking_id, bookings!inner(booking_ref, status, created_at)")
    .is("verified_at", null)
    .lte("expires_at", nowIso);

  let cancelledUnverified = 0;
  for (const v of unverified || []) {
    const booking = Array.isArray(v.bookings) ? v.bookings[0] : v.bookings;
    if (!booking || booking.status !== "pending") continue;
    if (booking.created_at > cutoffIso) continue; // Not old enough yet
    const { error: updateErr } = await supabase
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("id", v.booking_id);
    if (!updateErr) {
      cancelledUnverified++;
      notifySlack(`Auto-cancelled: #${booking.booking_ref} (email never verified)`, "booking");
    }
  }

  // 3. Abandoned pay-now Checkout sessions (C-8). A guest who starts but never
  // completes Stripe Checkout leaves a 'pending' booking holding inventory
  // (the overlap constraint counts 'pending'). It's normally freed by the
  // checkout.session.expired webhook, but if that event is lost the hold is
  // indefinite with zero money down. Sweep pending bookings that hold a real
  // Checkout session id, are older than the session TTL, and have no completed
  // payment — cross-checking Stripe so we never cancel a booking that actually
  // paid (a delayed webhook) or is still mid-checkout.
  const checkoutCutoffIso = new Date(
    Date.now() - ABANDONED_CHECKOUT_TTL_HOURS * 3600 * 1000
  ).toISOString();

  const { data: abandoned } = await supabase
    .from("bookings")
    .select("id, booking_ref, stripe_checkout_session_id, stripe_account_id")
    .eq("status", "pending")
    .not("stripe_checkout_session_id", "is", null)
    .neq("stripe_checkout_session_id", "pending")
    .lte("created_at", checkoutCutoffIso);

  let cancelledAbandoned = 0;
  let stripe: ReturnType<typeof getStripe> | null = null;
  try {
    stripe = getStripe();
  } catch {
    stripe = null; // Stripe not configured — skip the sweep, keep branches 1+2.
  }
  if (stripe && abandoned && abandoned.length > 0) {
    for (const b of abandoned) {
      // Never cancel a booking that already has a completed payment.
      const { data: paid } = await supabase
        .from("payments")
        .select("id")
        .eq("booking_id", b.id)
        .eq("status", "completed")
        .limit(1)
        .maybeSingle();
      if (paid) continue;

      // Cross-check Stripe before cancelling.
      try {
        const session = await stripe.checkout.sessions.retrieve(
          b.stripe_checkout_session_id as string,
          undefined,
          b.stripe_account_id ? { stripeAccount: b.stripe_account_id } : undefined
        );
        // Paid (webhook just delayed) or still open → leave it.
        if (session.payment_status === "paid" || session.status === "open") continue;
      } catch {
        // Retrieve failed (network / not found) — skip rather than risk a wrong cancel.
        continue;
      }

      const { error: updateErr } = await supabase
        .from("bookings")
        .update({ status: "cancelled" })
        .eq("id", b.id);
      if (!updateErr) {
        cancelledAbandoned++;
        notifySlack(`Auto-cancelled: #${b.booking_ref} (Stripe Checkout abandoned)`, "booking");
      }
    }
  }

  return NextResponse.json({
    cancelled_transfers: cancelledTransfers,
    cancelled_unverified: cancelledUnverified,
    cancelled_abandoned: cancelledAbandoned,
  });
}
