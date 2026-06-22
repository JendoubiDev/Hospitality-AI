import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { calcExtraPrice } from "@/lib/pricing/extras";
import { calculateRoomTotal } from "@/lib/pricing/booking-total";
import { nightsBetween } from "@/lib/utils/nights";
import { readPaymentPolicy, calculateSplit } from "@/lib/payment-policy";
import { normalizeCurrency } from "@/lib/currency";

const checkoutBodySchema = z.object({
  bookingRef: z.string().min(1).max(100),
  guestEmail: z.string().email(),
  guestName: z.string().max(200).optional(),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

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

    const rawBody = await request.json();
    const parsed = checkoutBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const { bookingRef, guestEmail, guestName, checkIn, checkOut } = parsed.data;

    // C-05: Look up the booking from the DB — never trust client-supplied prices.
    // Pull tiered-pricing columns + party size so calculateRoomTotal can apply
    // the same surcharges the widget previewed.
    const supabase = createAdminClient();
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, room_id, check_in, check_out, extras, payment_policy_snapshot, stripe_checkout_session_id, adults, children, children_under_age_count, city_tax_amount, city_tax_collect, rooms(name, price, property_id, base_guests, extra_adult_fee, child_fee, child_free_under_age, weekend_price, weekend_days, room_rate_periods(id, start_date, end_date, nightly_price, weekend_price, recurring_yearly))")
      .eq("booking_ref", bookingRef)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // H-4: Atomic checkout session claim — prevents double-charge on concurrent
    // requests (double-click, two tabs). Conditionally UPDATE to "pending" only
    // when stripe_checkout_session_id IS NULL. If 0 rows updated, someone beat us.
    if (booking.stripe_checkout_session_id) {
      return NextResponse.json(
        { error: "Checkout session already exists for this booking" },
        { status: 409 }
      );
    }
    const { data: claimed } = await supabase
      .from("bookings")
      .update({ stripe_checkout_session_id: "pending" })
      .eq("booking_ref", bookingRef)
      .is("stripe_checkout_session_id", null)
      .select("id")
      .maybeSingle();
    if (!claimed) {
      return NextResponse.json(
        { error: "Checkout session already exists for this booking" },
        { status: 409 }
      );
    }

    type RoomShape = {
      name: string;
      price: number;
      property_id: string;
      base_guests: number | null;
      extra_adult_fee: number | null;
      child_fee: number | null;
      child_free_under_age: number | null;
      weekend_price: number | null;
      weekend_days: number[] | null;
      room_rate_periods: Array<{ id: string; start_date: string; end_date: string; nightly_price: number; weekend_price: number | null; recurring_yearly: boolean }> | null;
    };
    const roomData = booking.rooms as RoomShape | RoomShape[] | null;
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
        .select(`
          currency,
          settings,
          connect_account:stripe_connect_accounts(stripe_account_id, charges_enabled)
        `)
        .eq("id", room.property_id)
        .single();
      const prop = propRaw as PropWithAccount | null;
      propSettings = (prop?.settings || {}) as Record<string, unknown>;
      // properties.currency (migration 099) is the source of truth; legacy
      // settings.currency kept as fallback for rows predating the backfill.
      propertyCurrency = normalizeCurrency(prop?.currency ?? propSettings.currency).toLowerCase();
      // T13: read connected account via FK join. The Supabase JS client returns
      // FK-joined rows as either a single object or an array depending on
      // cardinality inference — guard for both. bookings.stripe_account_id is
      // still set from this value below (historical pin used by reconcile /
      // refund / cancel / charge-balance routes, which keep the legacy field
      // per design).
      const connectAccount = Array.isArray(prop?.connect_account)
        ? prop?.connect_account[0]
        : prop?.connect_account;
      if (connectAccount?.charges_enabled && connectAccount.stripe_account_id) {
        stripeAccountId = connectAccount.stripe_account_id;
      }
    }

    const currencySymbol = propertyCurrency === "chf" ? "CHF" : "€";


    // ─── Tiered-pricing line items ─────────────────────────────────────
    // calculateRoomTotal returns a structured breakdown that we mirror as
    // separate Stripe line items so the guest sees "Room base", "Extra
    // adult", "Child" charges on the Stripe Checkout receipt instead of a
    // single mystery total.
    const adults = booking.adults ?? 2;
    const children = booking.children ?? 0;
    const childrenUnderAgeCount = booking.children_under_age_count ?? 0;
    const breakdown = calculateRoomTotal(
      {
        price: room.price,
        base_guests: room.base_guests,
        extra_adult_fee: room.extra_adult_fee,
        child_fee: room.child_fee,
        child_free_under_age: room.child_free_under_age,
        weekend_price: room.weekend_price,
        weekend_days: room.weekend_days,
        rate_periods: room.room_rate_periods ?? undefined,
      },
      { adults, children, children_under_age_count: childrenUnderAgeCount },
      nights,
      { checkIn: booking.check_in, checkOut: booking.check_out }
    );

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

    // Extra-adult surcharge (when host has set base_guests + extra_adult_fee)
    if (breakdown.extra_adults > 0 && room.extra_adult_fee && room.extra_adult_fee > 0) {
      lineItems.push({
        price_data: {
          currency: propertyCurrency,
          product_data: {
            name: `Extra adult${breakdown.extra_adults > 1 ? "s" : ""} (×${breakdown.extra_adults})`,
            description: `${nights} night${nights !== 1 ? "s" : ""}`,
          },
          unit_amount: Math.round(room.extra_adult_fee * breakdown.extra_adults * 100),
        },
        quantity: nights,
      });
    }

    // Paying children (children that aren't below the free-under-age threshold)
    if (breakdown.paying_children > 0 && room.child_fee && room.child_fee > 0) {
      lineItems.push({
        price_data: {
          currency: propertyCurrency,
          product_data: {
            name: `Children (×${breakdown.paying_children})`,
            description: `${nights} night${nights !== 1 ? "s" : ""}${
              breakdown.free_children > 0
                ? ` · ${breakdown.free_children} child${breakdown.free_children > 1 ? "ren" : ""} free under ${room.child_free_under_age}y`
                : ""
            }`,
          },
          unit_amount: Math.round(room.child_fee * breakdown.paying_children * 100),
        },
        quantity: nights,
      });
    }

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

    // City tax — only when collected online; the snapshot was computed at
    // booking creation (src/lib/actions/booking.ts) and is already inside
    // bookings.total, so checkout line items must include it to match.
    if (booking.city_tax_collect === "online" && Number(booking.city_tax_amount) > 0) {
      lineItems.push({
        price_data: {
          currency: propertyCurrency,
          product_data: { name: "Tourist tax / Tassa di soggiorno" },
          unit_amount: Math.round(Number(booking.city_tax_amount) * 100),
        },
        quantity: 1,
      });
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

    let session: Awaited<ReturnType<typeof stripe.checkout.sessions.create>>;
    try {
      session = stripeAccountId
        ? await stripe.checkout.sessions.create(sessionParams, {
            stripeAccount: stripeAccountId,
          })
        : await stripe.checkout.sessions.create(sessionParams);
    } catch (stripeErr) {
      // Release the "pending" claim so the guest can retry.
      await supabase
        .from("bookings")
        .update({ stripe_checkout_session_id: null })
        .eq("booking_ref", bookingRef);
      throw stripeErr;
    }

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
    Sentry.captureException(err, { extra: { context: "stripe/checkout" } });
    return NextResponse.json(
      { error: "Checkout failed" },
      { status: 500 }
    );
  }
}
