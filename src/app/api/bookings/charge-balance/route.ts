import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { getStripe } from "@/lib/stripe";
import { normalizeCurrency, formatMoney } from "@/lib/currency";
import { notifySlack } from "@/lib/slack";

/**
 * Manager-triggered manual balance charge.
 * Used when the manager wants to charge the balance early (before due_at)
 * or to retry a failed scheduled charge.
 */

export async function POST(request: NextRequest) {
  const auth = await requireAuth({ requireOwner: true }); // C-2: Stripe charge — owner only
  if (auth.error) return auth.error;

  const body = await request.json();
  const { booking_id } = body;
  if (!booking_id) return NextResponse.json({ error: "Missing booking_id" }, { status: 400 });

  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

  const supabase = createAdminClient();

  // FINDING-15: verify booking belongs to the caller's property before charging.
  // Without this, any authenticated manager can trigger an off-session charge
  // against any booking UUID they know — cross-tenant financial operation.
  // Use getOwnedPropertyIds (not getPropertyId) so multi-property hosts (#228)
  // can charge balance for bookings on any of their properties.
  const ownedIds = await getOwnedPropertyIds(auth.user.id);
  if (ownedIds.length === 0) {
    return NextResponse.json({ error: "No property associated with this account" }, { status: 403 });
  }

  // Fetch booking + its scheduled/failed balance payment row
  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select("id, booking_ref, paid, stripe_customer_id, stripe_payment_method, room_id, rooms!inner(property_id)")
    .eq("id", booking_id)
    .single();

  if (bookingErr || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const room = booking.rooms as unknown as { property_id: string } | null;
  if (!room || !ownedIds.includes(room.property_id)) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (!booking.stripe_customer_id || !booking.stripe_payment_method) {
    return NextResponse.json(
      { error: "No saved payment method for this booking. Send the guest a payment link instead." },
      { status: 400 }
    );
  }

  const { data: balanceRow, error: balanceErr } = await supabase
    .from("payments")
    .select("id, amount, attempt_count")
    .eq("booking_id", booking.id)
    .eq("kind", "balance")
    .in("status", ["scheduled", "failed"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (balanceErr || !balanceRow) {
    return NextResponse.json({ error: "No outstanding balance to charge" }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  // C-1 (audit): claim the row before charging so a double-click or a race with
  // the daily charge-balances cron cannot charge the guest twice. The conditional
  // UPDATE only succeeds while the row is still scheduled/failed; if the cron (or
  // a prior click) already flipped it to 'processing'/'completed', we bail.
  const attemptNo = (balanceRow.attempt_count || 0) + 1;
  const { data: claimed } = await supabase
    .from("payments")
    .update({ status: "processing", last_attempt_at: nowIso, attempt_count: attemptNo })
    .eq("id", balanceRow.id)
    .in("status", ["scheduled", "failed"])
    .select("id")
    .maybeSingle();
  if (!claimed) {
    return NextResponse.json({ error: "This balance is already being charged. Please refresh." }, { status: 409 });
  }

  // Resolve connected account and property currency for Direct Charges routing.
  // Currency must come from the property (not hardcoded) — CHF guests deposit
  // in CHF and the balance must fire in the same currency.
  // T16 host-account refactor: connected account comes from the FK-joined
  // stripe_connect_accounts row, not the deprecated property columns.
  let stripeAccountId: string | undefined;
  let chargeCurrency = "eur";
  if (booking.room_id) {
    const { data: roomRow } = await supabase
      .from("rooms")
      .select("property_id")
      .eq("id", booking.room_id)
      .single();
    if (roomRow?.property_id) {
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
        .eq("id", roomRow.property_id)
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
  }

  try {
    // For Direct Charges, the PaymentIntent must be created on the connected
    // account (via stripeAccount option). Using on_behalf_of on the platform
    // account is a different model and would fail with "No such customer" for
    // customers that were created on the connected account.
    const intent = await stripe.paymentIntents.create(
      {
        amount: Math.round(balanceRow.amount * 100),
        currency: chargeCurrency,
        customer: booking.stripe_customer_id,
        payment_method: booking.stripe_payment_method,
        off_session: true,
        confirm: true,
        metadata: {
          booking_ref: booking.booking_ref,
          payment_kind: "balance",
          triggered_by: "manager_manual",
        },
      },
      // C-1: same deterministic key as the cron, so a manual click and the cron
      // racing on the same attempt are deduped by Stripe (the row claim above is
      // the primary guard; this is defense-in-depth).
      {
        idempotencyKey: `balance-${balanceRow.id}-${attemptNo}`,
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
          attempt_count: (balanceRow.attempt_count || 0) + 1,
        })
        .eq("id", balanceRow.id);

      await supabase
        .from("bookings")
        .update({ paid: (booking.paid || 0) + balanceRow.amount })
        .eq("id", booking.id);

      notifySlack(`Balance charged manually: ${formatMoney(balanceRow.amount, normalizeCurrency(chargeCurrency), { decimals: 2 })} for booking ${booking.booking_ref}`, "payment");

      return NextResponse.json({ success: true, charged: balanceRow.amount });
    }

    await supabase
      .from("payments")
      .update({
        status: "failed",
        failure_reason: `stripe_status_${intent.status}`,
        last_attempt_at: nowIso,
        attempt_count: (balanceRow.attempt_count || 0) + 1,
      })
      .eq("id", balanceRow.id);

    return NextResponse.json(
      { error: `Charge requires customer action (${intent.status}). Send the guest a payment link.` },
      { status: 402 }
    );
  } catch (err) {
    const stripeErr = err as { code?: string; message?: string };
    await supabase
      .from("payments")
      .update({
        status: "failed",
        failure_reason: stripeErr.code || "unknown_error",
        last_attempt_at: nowIso,
        attempt_count: (balanceRow.attempt_count || 0) + 1,
      })
      .eq("id", balanceRow.id);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
