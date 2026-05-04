import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { rateLimit } from "@/lib/rate-limit";
import {
  findOrCreatePrice,
  STRIPE_PLAN_CATALOG,
  type StripePlanKey,
} from "@/lib/stripe/plans";

export async function POST(request: NextRequest) {
  // Rate limit: 5 checkout sessions per 15 minutes per IP
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`subscribe:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    const body = await request.json();
    const plan = body.plan as StripePlanKey;
    const billing = body.billing === "annual" ? "annual" : "monthly";

    if (!plan || !STRIPE_PLAN_CATALOG[plan]) {
      return NextResponse.json({ error: "Invalid plan. Use 'pro' or 'business'." }, { status: 400 });
    }

    const interval = billing === "annual" ? "year" as const : "month" as const;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    const price = await findOrCreatePrice(stripe, plan, interval);

    // Create checkout session for subscription
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: auth.user.email,
      line_items: [{ price: price.id, quantity: 1 }],
      metadata: {
        user_id: auth.user.id,
        plan,
      },
      subscription_data: {
        metadata: {
          user_id: auth.user.id,
          plan,
        },
      },
      success_url: `${baseUrl}/manager/settings/billing?billing=success`,
      cancel_url: `${baseUrl}/manager/settings/billing?billing=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[api/stripe/subscribe]", err);
    return NextResponse.json({ error: "Failed to create subscription" }, { status: 500 });
  }
}
