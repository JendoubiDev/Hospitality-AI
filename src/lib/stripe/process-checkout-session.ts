import { after } from "next/server";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack, notifySlackForHost } from "@/lib/slack";
import { sendPaymentReceipt } from "@/lib/email/payment-receipt";
import { notifyHostNewBooking, notifyHostPaymentReceived } from "@/lib/push/notify-host";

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
 * - Deferred receipt email + rental agreement PDF (via after())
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
        // Deposit only — paid increments by amountPaid; balance comes later
        const { data: current } = await supabase
          .from("bookings")
          .select("paid")
          .eq("booking_ref", bookingRef)
          .single();
        update.paid = (current?.paid || 0) + amountPaid;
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
        if (insertErr) throw insertErr;
      }
    });

    notifySlack(`Payment received: €${amountPaid} for booking ${bookingRef}`, "payment");

    // Web Push to host (respects payment_received preference). Done before
    // after() because the host wants the ping fast — receipt email + PDF can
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
        notifyHostPaymentReceived(pushPropertyId, {
          guestName: pushGuestName,
          amount: amountPaid,
          bookingRef,
          bookingId: pushBooking.id as string,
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
        notifySlackForHost(
          { propertyId: pushPropertyId },
          `New booking confirmed: ${pushGuestName ?? "Guest"} · #${bookingRef} · €${amountPaid}`,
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
          .select("id, booking_ref, check_in, check_out, total, paid, extras, guests(name, email), rooms(name, property_id)")
          .eq("booking_ref", bookingRef)
          .single();

        if (fullBooking) {
          const guest = Array.isArray(fullBooking.guests) ? fullBooking.guests[0] : fullBooking.guests;
          const room = Array.isArray(fullBooking.rooms) ? fullBooking.rooms[0] : fullBooking.rooms;

          let propertyName = "Your Property";
          let propertyAddress = "";
          let vatRate = 0;
          if (room?.property_id) {
            const { data: prop } = await supabase
              .from("properties")
              .select("name, address, settings")
              .eq("id", room.property_id)
              .single();
            if (prop) {
              propertyName = prop.name || propertyName;
              propertyAddress = prop.address || propertyAddress;
              vatRate = (prop.settings as { vatRate?: number })?.vatRate || 0;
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
          });
        }
      } catch (emailErr) {
        console.error("[processCheckoutSession] Payment receipt email failed:", emailErr);
      }

      // Auto-generate rental agreement PDF
      try {
        const { data: agrBooking } = await supabase
          .from("bookings")
          .select("id, booking_ref, check_in, check_out, total, guests(name, email), rooms(name, property_id)")
          .eq("booking_ref", bookingRef)
          .single();

        if (agrBooking) {
          const { data: existingAgr } = await supabase
            .from("rental_agreements")
            .select("id")
            .eq("booking_id", agrBooking.id)
            .single();

          if (!existingAgr) {
            const agrGuest = Array.isArray(agrBooking.guests) ? agrBooking.guests[0] : agrBooking.guests;
            const agrRoom = Array.isArray(agrBooking.rooms) ? agrBooking.rooms[0] : agrBooking.rooms;

            // Skip agreement generation if property is unknown (defensive)
            if (!agrRoom?.property_id) return;

            const agrPropertyId = agrRoom.property_id;
            let agrPropertyName = "Property";
            let agrPropertyAddress = "";
            let agrLocale = "en";

            const { data: agrProp } = await supabase
              .from("properties")
              .select("name, address, settings")
              .eq("id", agrPropertyId)
              .single();
            if (agrProp) {
              agrPropertyName = agrProp.name || agrPropertyName;
              agrPropertyAddress = agrProp.address || agrPropertyAddress;
              agrLocale = ((agrProp.settings as Record<string, unknown>)?.language as string) || "en";
            }

            const { DEFAULT_TEMPLATES } = await import("@/lib/agreements/templates");
            const { generateAgreementPdf } = await import("@/lib/agreements/generate-pdf");

            const agrTemplate = DEFAULT_TEMPLATES[agrLocale] || DEFAULT_TEMPLATES.en;
            const agrNights = Math.round(
              (new Date(agrBooking.check_out).getTime() - new Date(agrBooking.check_in).getTime()) /
                (1000 * 60 * 60 * 24)
            );

            const pdfBuffer = await generateAgreementPdf({
              propertyName: agrPropertyName,
              propertyAddress: agrPropertyAddress,
              guestName: agrGuest?.name || "Guest",
              guestEmail: agrGuest?.email || "",
              roomName: agrRoom?.name || "Room",
              checkIn: agrBooking.check_in,
              checkOut: agrBooking.check_out,
              nights: agrNights,
              total: agrBooking.total || 0,
              bookingRef: agrBooking.booking_ref || agrBooking.id,
              agreementText: agrTemplate,
            });

            const fileName = `agreements/${agrPropertyId}/${agrBooking.id}.pdf`;
            await supabase.storage
              .from("documents")
              .upload(fileName, pdfBuffer, { contentType: "application/pdf", upsert: true });

            await supabase.from("rental_agreements").insert({
              booking_id: agrBooking.id,
              property_id: agrPropertyId,
              template_snapshot: agrTemplate,
              pdf_url: fileName,
              status: "pending",
            });
          }
        }
      } catch (agrErr) {
        console.error("[processCheckoutSession] Agreement generation failed:", agrErr);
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
