import Stripe from "stripe";

// -----------------------------------------------------------------------
// Simulated Stripe webhook delivery for E2E.
//
// `checkout.session.completed` is the event the real /api/stripe/checkout
// session fires when a guest finishes paying. We never reach Stripe's hosted
// page in CI, so we synthesize the event with the SAME metadata shape the
// checkout route writes (the webhook keys off metadata.booking_ref), sign it
// with Stripe's own test-header helper, and POST it to the real webhook route.
//
// Signing is pure local crypto (HMAC over the payload + the webhook secret) —
// it does NOT call the Stripe API, so a dummy `sk_test_dummy` constructor key
// is enough. The webhook route's own getStripe() also needs a key set in the
// APP env (any sk_test_ value) so constructEvent runs instead of 503-ing.
// -----------------------------------------------------------------------

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "whsec_e2e_local";

// generateTestHeaderString / constructEvent are offline crypto — a placeholder
// secret key satisfies the SDK constructor without ever touching the network.
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_dummy", {
  apiVersion: "2026-03-25.dahlia",
});

export interface SimulateCheckoutOpts {
  bookingRef: string;
  /** Amount in major units (e.g. 100 for €100). Becomes amount_total in cents. */
  amountTotal: number;
  /** Optional pre-created Checkout Session id (from the real checkout route). */
  sessionId?: string;
  /** Currency (lowercase, Stripe-style). Defaults to "eur". */
  currency?: string;
}

/**
 * Build, sign and POST a `checkout.session.completed` event to the real
 * webhook route. Returns the HTTP status the webhook responded with.
 *
 * The session object deliberately OMITS `payment_intent` — without a real
 * Stripe-created PI there is nothing to retrieve, and processCheckoutSession
 * skips the PI lookup when it's absent (so no live Stripe API call is made).
 * The booking is still flipped to `confirmed` purely off metadata.booking_ref.
 */
export async function simulateCheckoutCompleted(
  baseURL: string,
  { bookingRef, amountTotal, sessionId, currency = "eur" }: SimulateCheckoutOpts,
): Promise<number> {
  const id = `cs_e2e_${Date.now()}_${Math.floor(Math.random() * 1e4)}`;
  const event = {
    // Unique per call → webhook idempotency (stripe_webhook_logs) never
    // dedupes a fresh simulated delivery.
    id: `evt_e2e_${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
    object: "event",
    type: "checkout.session.completed",
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: sessionId || id,
        object: "checkout.session",
        amount_total: Math.round(amountTotal * 100),
        currency,
        payment_status: "paid",
        status: "complete",
        // payment_intent intentionally absent — see fn doc.
        payment_method_types: ["card"],
        // MATCH the real checkout route's metadata (route.ts: metadata.booking_ref
        // + payment_kind "full"). The webhook reads booking_ref to find the row.
        metadata: {
          booking_ref: bookingRef,
          payment_kind: "full",
        },
      },
    },
  };

  const payload = JSON.stringify(event);
  // The SDK type marks every field required, but at runtime only payload+secret
  // are needed — it defaults timestamp (now), scheme (v1) and computes the
  // signature. Cast to satisfy the over-strict type.
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: WEBHOOK_SECRET,
  } as Parameters<typeof stripe.webhooks.generateTestHeaderString>[0]);

  const res = await fetch(`${baseURL}/api/stripe/webhook`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": signature,
    },
    body: payload,
  });
  return res.status;
}
