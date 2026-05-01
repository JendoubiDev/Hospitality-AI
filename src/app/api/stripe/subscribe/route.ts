import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { rateLimit } from "@/lib/rate-limit";

const PLANS = {
  pro: {
    name: "Bedly Pro",
    monthlyPrice: 5900, // €59/month if paying monthly
    annualPrice: 58800, // €49/month × 12 = €588/year (yearly billing — discounted)
    description: "5 rooms, unlimited bookings, AI features, 0% fees",
  },
  business: {
    name: "Bedly Business",
    monthlyPrice: 17900, // €179/month if paying monthly
    annualPrice: 178800, // €149/month × 12 = €1,788/year (yearly billing — discounted)
    description: "10 rooms, multi-property, white-label, priority support",
  },
} as const;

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
    const plan = body.plan as keyof typeof PLANS;
    const billing = body.billing === "annual" ? "annual" : "monthly";

    if (!plan || !PLANS[plan]) {
      return NextResponse.json({ error: "Invalid plan. Use 'pro' or 'business'." }, { status: 400 });
    }

    const planConfig = PLANS[plan];
    const isAnnual = billing === "annual";
    const interval = isAnnual ? "year" as const : "month" as const;
    const amount = isAnnual ? planConfig.annualPrice : planConfig.monthlyPrice;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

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

    // Find or create the price for the selected billing period
    const prices = await stripe.prices.list({ product: product.id, active: true, limit: 10 });
    let price = prices.data.find(
      (p) => p.unit_amount === amount && p.recurring?.interval === interval
    );

    if (!price) {
      price = await stripe.prices.create({
        product: product.id,
        unit_amount: amount,
        currency: "eur",
        recurring: { interval },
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
      success_url: `${baseUrl}/manager/settings/billing?billing=success`,
      cancel_url: `${baseUrl}/manager/settings/billing?billing=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[api/stripe/subscribe]", err);
    return NextResponse.json({ error: "Failed to create subscription" }, { status: 500 });
  }
}
