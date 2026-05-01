import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { calcExtraPrice } from "@/lib/pricing/extras";
import { nightsBetween } from "@/lib/utils/nights";
import { readPaymentPolicy, calculateSplit } from "@/lib/payment-policy";

export async function POST(request: NextRequest) {
  try {
    // Rate limit checkout attempts
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = await rateLimit(`checkout:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }
    const body = await request.json();
    const { bookingRef, guestEmail, guestName, checkIn, checkOut } = body;

    if (!bookingRef || !guestEmail) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // C-05: Look up the booking from the DB — never trust client-supplied prices
    const supabase = createAdminClient();
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, room_id, check_in, check_out, extras, payment_policy_snapshot, rooms(name, price, property_id)")
      .eq("booking_ref", bookingRef)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const roomData = booking.rooms as { name: string; price: number; property_id: string } | { name: string; price: number; property_id: string }[] | null;
    const room = Array.isArray(roomData) ? roomData[0] : roomData;
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const nights = nightsBetween(booking.check_in, booking.check_out);

    // Use the request's own origin so preview/staging deployments redirect
    // guests back to themselves (staging.bedly.io) after Stripe Checkout —
    // not to production. The env var is kept as an explicit override for the
    // rare case we need to force a domain.
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    // ─── Resolve property currency + payment policy ───────────────────────────
    // Fetch property settings once; use for both currency and payment policy.
    let propertyCurrency = "eur";
    let propSettings: Record<string, unknown> = {};

    let stripeAccountId: string | undefined;
    if (room.property_id) {
      const { data: prop } = await supabase
        .from("properties")
        .select("settings, stripe_account_id, stripe_charges_enabled")
        .eq("id", room.property_id)
        .single();
      propSettings = (prop?.settings || {}) as Record<string, unknown>;
      // settings.currency is set by the geo-pricing middleware ("eur" | "chf")
      if (typeof propSettings.currency === "string" && propSettings.currency) {
        propertyCurrency = propSettings.currency.toLowerCase();
      }
      // Direct Charges: route payment through host's connected account when onboarded
      if (prop?.stripe_charges_enabled && prop.stripe_account_id) {
        stripeAccountId = prop.stripe_account_id;
      }
    }

    const currencySymbol = propertyCurrency === "chf" ? "CHF" : "€";


    // Build line items from DB-sourced prices only
    const lineItems: Array<{
      price_data: {
        currency: string;
        product_data: { name: string; description?: string };
        unit_amount: number;
      };
      quantity: number;
    }> = [
      {
        price_data: {
          currency: propertyCurrency,
          product_data: {
            name: room.name,
            description: `${nights} night${nights !== 1 ? "s" : ""} · ${booking.check_in} → ${booking.check_out}`,
          },
          unit_amount: Math.round(room.price * 100),
        },
        quantity: nights,
      },
    ];

    // Extras are stored in the booking; look up authoritative prices from extras table
    const extrasArray = (booking.extras as Array<{ id?: string; name: string; price: number }>) || [];
    const extraIds = extrasArray.map((e) => e.id).filter(Boolean) as string[];

    if (extraIds.length > 0) {
      const { data: dbExtras } = await supabase
        .from("extras")
        .select("id, name, price, unit")
        .in("id", extraIds);

      for (const extra of dbExtras || []) {
        if (extra.price > 0) {
          const totalPrice = calcExtraPrice({ price: extra.price, unit: extra.unit }, nights);
          lineItems.push({
            price_data: {
              currency: propertyCurrency,
              product_data: { name: extra.name },
              unit_amount: Math.round(totalPrice * 100),
            },
            quantity: 1,
          });
        }
      }
    }

    // Compute the booking total from the line items, then apply the payment
    // policy snapshot to figure out what we charge NOW vs later.
    const totalCents = lineItems.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
    const total = totalCents / 100;

    // Prefer the snapshot stored on the booking. Fallback to the property's
    // current policy for legacy bookings created before this column existed.
    let paymentPolicy = booking.payment_policy_snapshot
      ? readPaymentPolicy({ payment_policy: booking.payment_policy_snapshot })
      : null;
    if (!paymentPolicy) {
      paymentPolicy = readPaymentPolicy(propSettings);
    }
    if (!paymentPolicy) paymentPolicy = readPaymentPolicy({});

    const split = calculateSplit(paymentPolicy, total, booking.check_in);

    // If we're collecting a deposit only, replace the line items with a single
    // "Deposit for booking #XXXX" line and stash the original breakdown in metadata.
    const checkoutLineItems = split.has_balance
      ? [
          {
            price_data: {
              currency: propertyCurrency,
              product_data: {
                name: `Deposit · ${room.name}`,
                description: `${nights} night${nights !== 1 ? "s" : ""} · balance ${currencySymbol}${split.balance_amount} due ${split.balance_due_at?.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`,
              },
              unit_amount: Math.round(split.deposit_amount * 100),
            },
            quantity: 1,
          },
        ]
      : lineItems;

    // Direct Charges: when the host has an active connected account, create the
    // Checkout Session ON the connected account (via the `stripeAccount` request
    // option). Funds settle directly to the host's Stripe balance — Bedly's
    // platform never holds them. No application_fee_amount is set: the host
    // onboarding email (host-payment-model.ts) explicitly commits to "Bedly
    // charges only your monthly subscription — never a per-booking fee", and
    // CLAUDE.md describes Bedly's pricing as flat monthly subscription with no
    // hidden booking fees. Revenue comes from the subscription tiers, not from
    // the payment flow.
    //
    // For Bedly's own demo property (no stripe_account_id) we keep the legacy
    // platform-account flow so the demo widget still works without a Connect
    // setup.
    const sessionParams: Parameters<typeof stripe.checkout.sessions.create>[0] = {
      // Omit payment_method_types → Stripe uses the Dashboard's dynamic
      // payment methods (card, Apple/Google Pay, Link, PayPal, SEPA, Klarna,
      // Bancontact, iDEAL, Giropay, Sofort, Twint CH-only, etc.) and shows
      // each guest only the methods available in their country/currency.
      // When setup_future_usage=off_session is set (deposit flow), Stripe
      // automatically filters out methods that don't support off-session
      // future charges — effectively falling back to card + SEPA only.
      mode: "payment",
      customer_email: guestEmail,
      customer_creation: split.has_balance ? "always" : undefined,
      line_items: checkoutLineItems,
      // Save the payment method off-session if we'll need to charge the balance later.
      payment_intent_data: split.has_balance
        ? {
            setup_future_usage: "off_session",
            statement_descriptor_suffix: "via Bedly",
            metadata: { booking_ref: bookingRef, payment_kind: "deposit" },
          }
        : {
            statement_descriptor_suffix: "via Bedly",
            metadata: { booking_ref: bookingRef, payment_kind: "full" },
          },
      metadata: {
        booking_ref: bookingRef,
        guest_name: guestName || "",
        guest_email: guestEmail,
        check_in: checkIn || booking.check_in,
        check_out: checkOut || booking.check_out,
        payment_kind: split.has_balance ? "deposit" : "full",
        deposit_amount: String(split.deposit_amount),
        balance_amount: String(split.balance_amount),
      },
      success_url: `${baseUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}&ref=${bookingRef}`,
      cancel_url: `${baseUrl}/booking/cancelled?ref=${bookingRef}`,
    };

    const session = stripeAccountId
      ? await stripe.checkout.sessions.create(sessionParams, {
          stripeAccount: stripeAccountId,
        })
      : await stripe.checkout.sessions.create(sessionParams);

    // Persist the session id (and the connected account, if any) on the booking
    // row so /api/bookings/[ref]/reconcile-stripe can re-fetch the session
    // later if a webhook event is missed. Direct Charges sessions can only be
    // retrieved with the same stripeAccount they were created on, so we need
    // both fields to reconcile.
    await supabase
      .from("bookings")
      .update({
        stripe_checkout_session_id: session.id,
        ...(stripeAccountId ? { stripe_account_id: stripeAccountId } : {}),
      })
      .eq("booking_ref", bookingRef);

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error("[Stripe Checkout]", err);
    return NextResponse.json(
      { error: "Checkout failed" },
      { status: 500 }
    );
  }
}
