import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";

const PLANS = {
  pro: { name: "Bedly Pro", price: 2900, description: "5 rooms, unlimited bookings, AI features, 0% fees" },
  business: { name: "Bedly Business", price: 5900, description: "10 rooms, multi-property, white-label, priority support" },
} as const;

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    const body = await request.json();
    const plan = body.plan as keyof typeof PLANS;

    if (!plan || !PLANS[plan]) {
      return NextResponse.json({ error: "Invalid plan. Use 'pro' or 'business'." }, { status: 400 });
    }

    const planConfig = PLANS[plan];
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

    // Find or create the Stripe product
    const products = await stripe.products.list({ limit: 10 });
    let product = products.data.find((p) => p.metadata.bedly_plan === plan);

    if (!product) {
      product = await stripe.products.create({
        name: planConfig.name,
        description: planConfig.description,
        metadata: { bedly_plan: plan },
      });
    }

    // Find or create the price
    const prices = await stripe.prices.list({ product: product.id, active: true, limit: 5 });
    let price = prices.data.find(
      (p) => p.unit_amount === planConfig.price && p.recurring?.interval === "month"
    );

    if (!price) {
      price = await stripe.prices.create({
        product: product.id,
        unit_amount: planConfig.price,
        currency: "eur",
        recurring: { interval: "month" },
      });
    }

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
      success_url: `${baseUrl}/manager/settings/account?billing=success`,
      cancel_url: `${baseUrl}/manager/settings/account?billing=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[api/stripe/subscribe]", err);
    return NextResponse.json({ error: "Failed to create subscription" }, { status: 500 });
  }
}
