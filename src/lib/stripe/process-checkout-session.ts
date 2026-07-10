import { after } from "next/server";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack, notifySlackForHost } from "@/lib/slack";
import { sendPaymentReceipt } from "@/lib/email/payment-receipt";
import { notifyHostNewBooking, notifyHostPaymentReceived } from "@/lib/push/notify-host";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

// ─── Retry helper ───
async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  delayMs = 200
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      await new Promise((r) => setTimeout(r, delayMs * attempt));
    }
  }
  throw new Error("Retry exhausted");
}

/**
 * Shared checkout.session.completed handler used by both the platform webhook
 * and the Connect webhook.
 *
 * Handles:
 * - Booking payment confirmation (deposit or full)
 * - Payment record insert/update
 * - Slack + push notifications
 * - Deferred receipt email (via after())
 * - Website order payment status update
 *
 * NOT handled here (platform-only, not triggered by Connect sessions):
 * - Subscription checkout (plan + user_id metadata → handled in platform
 *   webhook's own case body because it needs the local updateOwnerSubscriptionState
 *   helper)
 *
 * The key difference between the two call sites is `options.stripeAccount`:
 * when set, any Stripe API call that references a PaymentIntent is routed to
 * the connected account rather than the platform.
 */
export async function processCheckoutSession(
  session: Stripe.Checkout.Session,
  stripe: Stripe,
  supabase: ReturnType<typeof createAdminClient>,
  options: { stripeAccount?: string }
): Promise<void> {
  // ─── Booking payment ─────────────────────────────────────────────────────
  const bookingRef = session.metadata?.booking_ref;
  if (bookingRef && bookingRef !== "pending") {
    const amountPaid = (session.amount_total || 0) / 100;

    // C-16: Before confirming, check for overlapping confirmed bookings on the
    // same room+dates. If an overlap exists, log it and skip confirmation to
    // prevent double-booking.
    const { data: pendingBooking } = await supabase
      .from("bookings")
      .select("id, room_id, check_in, check_out")
      .eq("booking_ref", bookingRef)
      .single();

    if (pendingBooking) {
      const { data: overlaps } = await supabase
        .from("bookings")
        .select("id, booking_ref")
        .eq("room_id", pendingBooking.room_id)
        .eq("status", "confirmed")
        .neq("booking_ref", bookingRef)
        .lt("check_in", pendingBooking.check_out)
        .gt("check_out", pendingBooking.check_in);

      if (overlaps && overlaps.length > 0) {
        console.error(
          `[processCheckoutSession] C-16: Overlap detected for booking ${bookingRef} on room ${pendingBooking.room_id}. Conflicting bookings: ${overlaps.map((o) => o.booking_ref).join(", ")}. Skipping confirmation.`
        );
        // Return without processing — not a transient error, so callers must
        // not throw (which would cause Stripe to retry indefinitely).
        return;
      }
    }

    // Distinguish deposit-only vs full payment based on metadata set in checkout
    const paymentKind = (session.metadata?.payment_kind as "deposit" | "full") || "full";

    // Pull the underlying PaymentIntent so we can capture the saved
    // payment_method (needed for off-session balance charges later).
    // When processing a Direct Charges session the PI lives on the connected
    // account — pass stripeAccount so the retrieve call is routed correctly.
    let savedPaymentMethod: string | null = null;
    if (session.payment_intent) {
      try {
        const pi = await stripe.paymentIntents.retrieve(
          session.payment_intent as string,
          undefined,
          options.stripeAccount ? { stripeAccount: options.stripeAccount } : undefined
        );
        savedPaymentMethod = (pi.payment_method as string) || null;
      } catch (piErr) {
        console.error("[processCheckoutSession] Failed to retrieve PaymentIntent:", piErr);
      }
    }

    await withRetry(async () => {
      const update: Record<string, unknown> = { status: "confirmed" };
      if (paymentKind === "deposit") {
        // C-7 (audit): the deposit increment is NOT idempotent — on a webhook
        // retry or the error-reclaim path (C-6) running twice, `paid` would be
        // bumped again → paid = 2×deposit. Guard on whether this PaymentIntent
        // is already recorded as a completed payment; if so, this session was
        // already processed, so leave `paid` untouched. (The payment row is
        // written in the block below with stripe_id = this PaymentIntent.)
        const intentId = session.payment_intent as string | null;
        const { data: alreadyRecorded } = intentId
          ? await supabase
              .from("payments")
              .select("id")
              .eq("stripe_id", intentId)
              .eq("status", "completed")
              .maybeSingle()
          : { data: null };
        if (!alreadyRecorded) {
          const { data: current } = await supabase
            .from("bookings")
            .select("paid")
            .eq("booking_ref", bookingRef)
            .single();
          update.paid = (current?.paid || 0) + amountPaid;
        }
        if (session.customer) update.stripe_customer_id = session.customer as string;
        if (savedPaymentMethod) update.stripe_payment_method = savedPaymentMethod;
      } else {
        update.paid = amountPaid;
      }
      const { error } = await supabase
        .from("bookings")
        .update(update)
        .eq("booking_ref", bookingRef);
      if (error) throw error;
    });

    await withRetry(async () => {
      const { data: booking, error } = await supabase
        .from("bookings")
        .select("id")
        .eq("booking_ref", bookingRef)
        .single();
      if (error) throw error;
      if (!booking) return;

      // C·N-3 (Round 2 review): if a concurrent reconcile already completed
      // this PaymentIntent, the scheduled lookup below finds nothing and the
      // fresh insert would hit the stripe_id unique index (23505) → throw →
      // webhook 500 → Stripe redelivers the event into the same conflict
      // forever. Mirror reconcile's pre-check: this PI already recorded for
      // this booking means there is nothing left to write.
      const intentId = session.payment_intent as string | null;
      if (intentId) {
        const { data: piRecorded } = await supabase
          .from("payments")
          .select("id")
          .eq("booking_id", booking.id)
          .eq("stripe_id", intentId)
          .eq("kind", paymentKind === "deposit" ? "deposit" : "full")
          .limit(1)
          .maybeSingle();
        if (piRecorded) return;
      }

      // Look for an existing scheduled payment row of the right kind that we
      // pre-created in submitBooking. If found, update it to 'completed';
      // otherwise insert a fresh row (fallback for legacy / full payments).
      const { data: scheduled } = await supabase
        .from("payments")
        .select("id")
        .eq("booking_id", booking.id)
        .eq("kind", paymentKind === "deposit" ? "deposit" : "full")
        .eq("status", "scheduled")
        .limit(1)
        .maybeSingle();

      if (scheduled) {
        const { error: updErr } = await supabase
          .from("payments")
          .update({
            status: "completed",
            stripe_id: session.payment_intent as string,
            amount: amountPaid,
          })
          .eq("id", scheduled.id);
        if (updErr) throw updErr;
      } else {
        const { error: insertErr } = await supabase.from("payments").insert({
          booking_id: booking.id,
          amount: amountPaid,
          method: session.payment_method_types?.[0] || "card",
          stripe_id: session.payment_intent as string,
          status: "completed",
          kind: paymentKind === "deposit" ? "deposit" : "full",
        });
        // #463: the C·N-3 pre-check above narrows the reconcile↔webhook race
        // but two truly-simultaneous runs can still both pass it and collide
        // here. A unique-violation means the OTHER writer recorded this PI —
        // the desired end state exists, so ack instead of 500ing the webhook
        // into Stripe's redelivery loop.
        if (insertErr?.code === "23505") return;
        if (insertErr) throw insertErr;
      }
    });

    // NOTE: property currency not yet resolved here (push block below resolves it);
    // defaulting to EUR for this generic payment Slack ping.
    notifySlack(`Payment received: €${amountPaid} for booking ${bookingRef}`, "payment");

    // Web Push to host (respects payment_received preference). Done before
    // after() because the host wants the ping fast — receipt email can
    // lag without affecting the notification.
    try {
      const { data: pushBooking } = await supabase
        .from("bookings")
        .select("id, guests(name), rooms(name, property_id)")
        .eq("booking_ref", bookingRef)
        .single();
      const pushGuest = (pushBooking as { guests?: { name?: string } | { name?: string }[] } | null)?.guests;
      const pushGuestName = (Array.isArray(pushGuest) ? pushGuest[0]?.name : pushGuest?.name) ?? null;
      const pushRoom = (pushBooking as { rooms?: { name?: string; property_id?: string } | { name?: string; property_id?: string }[] } | null)?.rooms;
      const pushPropertyId = (Array.isArray(pushRoom) ? pushRoom[0]?.property_id : pushRoom?.property_id) ?? null;
      const pushRoomName = (Array.isArray(pushRoom) ? pushRoom[0]?.name : pushRoom?.name) ?? null;
      if (pushPropertyId && pushBooking?.id) {
        // Resolve property currency for push/Slack labels.
        let pushPropertyCurrency = "EUR";
        try {
          const { data: pushProp } = await supabase
            .from("properties")
            .select("currency")
            .eq("id", pushPropertyId)
            .single();
          if ((pushProp as { currency?: string | null } | null)?.currency) {
            pushPropertyCurrency = (pushProp as { currency?: string }).currency!;
          }
        } catch { /* non-critical */ }

        notifyHostPaymentReceived(pushPropertyId, {
          guestName: pushGuestName,
          amount: amountPaid,
          bookingRef,
          bookingId: pushBooking.id as string,
          currency: pushPropertyCurrency,
        });
        // Also fire "new booking" push + per-host Slack for the case where the
        // host missed the initial creation notification (email-verify pending
        // bookings don't push on creation). Idempotent — duplicate pushes to
        // the same user are deduplicated client-side via the `tag` field.
        notifyHostNewBooking(pushPropertyId, {
          guestName: pushGuestName,
          roomName: pushRoomName,
          bookingRef,
          bookingId: pushBooking.id as string,
        });
        const amountLabel = formatMoney(amountPaid, normalizeCurrency(pushPropertyCurrency));
        notifySlackForHost(
          { propertyId: pushPropertyId },
          `New booking confirmed: ${pushGuestName ?? "Guest"} · #${bookingRef} · ${amountLabel}`,
          "booking",
        );
      }
    } catch (pushErr) {
      console.error("[processCheckoutSession] push lookup failed", pushErr);
    }

    // ─── Defer email + PDF generation post-response via after() ─────────────
    // These are non-critical side-effects that must not block the 200 OK we
    // owe Stripe within its timeout window.
    after(async () => {
      // Send payment receipt email
      try {
        const { data: fullBooking } = await supabase
          .from("bookings")
          .select("id, booking_ref, check_in, check_out, total, paid, extras, guests(name, email, language), rooms(name, property_id)")
          .eq("booking_ref", bookingRef)
          .single();

        if (fullBooking) {
          const guest = Array.isArray(fullBooking.guests) ? fullBooking.guests[0] : fullBooking.guests;
          const room = Array.isArray(fullBooking.rooms) ? fullBooking.rooms[0] : fullBooking.rooms;

          let propertyName = "Your Property";
          let propertyAddress = "";
          let vatRate = 0;
          let propertyCurrency = "EUR";
          if (room?.property_id) {
            const { data: prop } = await supabase
              .from("properties")
              .select("name, address, settings, currency")
              .eq("id", room.property_id)
              .single();
            if (prop) {
              propertyName = prop.name || propertyName;
              propertyAddress = prop.address || propertyAddress;
              vatRate = (prop.settings as { vatRate?: number })?.vatRate || 0;
              propertyCurrency = (prop as { currency?: string | null }).currency || "EUR";
            }
          }

          const nights = Math.round(
            (new Date(fullBooking.check_out).getTime() - new Date(fullBooking.check_in).getTime()) / (1000 * 60 * 60 * 24)
          );
          const extras = Array.isArray(fullBooking.extras)
            ? (fullBooking.extras as Array<{ name: string; price: number }>)
            : [];

          await sendPaymentReceipt({
            guestName: guest?.name || "Guest",
            guestEmail: guest?.email || "",
            bookingRef,
            roomName: room?.name || "Room",
            checkIn: fullBooking.check_in,
            checkOut: fullBooking.check_out,
            nights,
            total: fullBooking.total || amountPaid,
            paid: amountPaid,
            extras,
            paymentMethod: session.payment_method_types?.[0] || "card",
            stripeId: (session.payment_intent as string) || "",
            propertyName,
            propertyAddress,
            vatRate,
            currency: normalizeCurrency(propertyCurrency),
            language: (guest as { language?: string | null } | null)?.language,
          });
        }
      } catch (emailErr) {
        console.error("[processCheckoutSession] Payment receipt email failed:", emailErr);
      }

    });
  }

  // ─── Website order payment ────────────────────────────────────────────────
  // Website orders are always platform-side payments, but including them here
  // is harmless — the metadata keys won't be present on Connect sessions.
  const orderType = session.metadata?.type;
  const orderId = session.metadata?.order_id;
  if (orderType === "website_order" && orderId) {
    await withRetry(async () => {
      const { error } = await supabase
        .from("website_orders")
        .update({ status: "paid", stripe_id: session.payment_intent as string })
        .eq("id", orderId);
      if (error) throw error;
    });
  }
}
