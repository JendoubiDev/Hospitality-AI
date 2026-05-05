import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  findOrCreatePrice,
  type StripePlanKey,
  type StripeInterval,
} from "@/lib/stripe/plans";

/**
 * Stripe Customer Portal session.
 *
 * Two modes:
 *
 * 1. Generic — POST with empty body. Drops the user on the portal landing
 *    page where they can update their card, view invoices, or cancel.
 *
 * 2. Plan-switch — POST { intent: "switch_to_plan", targetPlan, interval }.
 *    Returns a portal session pre-scoped to a one-step "switch to this
 *    price" flow. Stripe handles proration math.
 *
 * The default Stripe portal config does NOT expose plan switching, so
 * "Switch to annual" would silently fall through to the generic page.
 * `flow_data: { type: "subscription_update_confirm" }` bypasses that
 * config and forces the switch UI on regardless.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    let body: { intent?: string; targetPlan?: StripePlanKey; interval?: StripeInterval } = {};
    try {
      body = await request.json();
    } catch {
      // Empty body is fine — generic portal session.
    }

    // Look up the customer's Stripe ID from the property settings JSON.
    const supabase = createAdminClient();
    const { data: properties } = await supabase
      .from("properties")
      .select("settings")
      .contains("settings", { owner_user_id: auth.user.id })
      .limit(1);

    const stripeCustomerId = (properties?.[0]?.settings as { stripe_customer_id?: string })?.stripe_customer_id;
    if (!stripeCustomerId) {
      return NextResponse.json({ error: "No subscription found" }, { status: 404 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    // Plan-switch flow: confirm a specific price for the customer's active sub.
    if (body.intent === "switch_to_plan" && body.targetPlan && body.interval) {
      // Find the customer's current active subscription. Cancelled / past_due
      // subs don't have a "switch" path — they need a new checkout.
      const subs = await stripe.subscriptions.list({
        customer: stripeCustomerId,
        status: "active",
        limit: 1,
      });
      const sub = subs.data[0];
      if (!sub) {
        return NextResponse.json(
          { error: "No active subscription to switch" },
          { status: 400 },
        );
      }
      const subItemId = sub.items.data[0]?.id;
      if (!subItemId) {
        return NextResponse.json({ error: "Subscription has no items" }, { status: 400 });
      }

      const targetPrice = await findOrCreatePrice(stripe, body.targetPlan, body.interval);

      const session = await stripe.billingPortal.sessions.create({
        customer: stripeCustomerId,
        return_url: `${baseUrl}/manager/settings/billing?billing=updated`,
        flow_data: {
          type: "subscription_update_confirm",
          subscription_update_confirm: {
            subscription: sub.id,
            items: [{ id: subItemId, price: targetPrice.id, quantity: 1 }],
          },
        },
      });

      return NextResponse.json({ url: session.url });
    }

    // Generic portal session.
    const session = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: `${baseUrl}/manager/settings/billing`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    // Surface Stripe-specific details so we can tell apart a missing
    // portal config, a customer/price mismatch, and a network failure.
    const stripeErr = err as { type?: string; code?: string; message?: string; raw?: { message?: string } };
    console.error("[api/stripe/portal]", {
      type: stripeErr?.type,
      code: stripeErr?.code,
      message: stripeErr?.message,
      raw: stripeErr?.raw?.message,
    });
    return NextResponse.json(
      {
        error: "Failed to create portal session",
        detail: stripeErr?.message ?? "unknown",
      },
      { status: 500 },
    );
  }
}
