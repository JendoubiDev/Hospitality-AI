import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { rateLimit } from "@/lib/rate-limit";
import {
  findOrCreatePrice,
  STRIPE_PLAN_CATALOG,
  type StripePlanKey,
} from "@/lib/stripe/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildPerUnitLineItems } from "@/lib/stripe/per-unit-checkout";

const subscribeBodySchema = z.object({
  plan: z.enum(["pro", "business"] as [StripePlanKey, ...StripePlanKey[]]),
  billing: z.enum(["monthly", "annual"]).optional().default("monthly"),
});

export async function POST(request: NextRequest) {
  // Rate limit: 5 checkout sessions per 15 minutes per IP
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`subscribe:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  try {
    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    const rawBody = await request.json();
    const parsed = subscribeBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const { plan, billing } = parsed.data;

    const interval = billing === "annual" ? "year" as const : "month" as const;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    // ── Phase 3: dormant per-unit path. Off by default; legacy path below is
    // byte-for-byte unchanged when NEW_BILLING_ENABLED is unset. ──
    if (process.env.NEW_BILLING_ENABLED === "true") {
      const admin = createAdminClient();
      const { data: props } = await admin
        .from("properties")
        .select("id")
        .eq("owner_user_id", auth.user.id)
        .is("archived_at", null);
      const propertyIds = (props ?? []).map((p: { id: string }) => p.id);
      const propertyCount = Math.max(1, propertyIds.length);
      let unitCount = 0;
      if (propertyIds.length > 0) {
        const { count } = await admin
          .from("rooms")
          .select("id", { count: "exact", head: true })
          .in("property_id", propertyIds);
        unitCount = count ?? 0;
      }

      const built = await buildPerUnitLineItems(stripe, {
        properties: propertyCount,
        units: unitCount,
        interval,
        currency: "eur", // CHF geo-selection is a launch-time item (see spec §Out of scope)
      });
      if (built.requiresEnterprise) {
        return NextResponse.json(
          { error: "Your size requires an Enterprise plan.", requiresEnterprise: true },
          { status: 409 },
        );
      }

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer_email: auth.user.email,
        line_items: built.lineItems,
        metadata: { user_id: auth.user.id, plan: "pro", billing_model: "per_unit" },
        subscription_data: {
          metadata: { user_id: auth.user.id, plan: "pro", billing_model: "per_unit" },
        },
        success_url: `${baseUrl}/manager/settings/billing?billing=success`,
        cancel_url: `${baseUrl}/manager/settings/billing?billing=cancelled`,
      });
      return NextResponse.json({ url: session.url });
    }

    if (!STRIPE_PLAN_CATALOG[plan]) {
      return NextResponse.json({ error: "Invalid plan. Use 'pro' or 'business'." }, { status: 400 });
    }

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
    Sentry.captureException(err, { extra: { context: "stripe/subscribe" } });
    return NextResponse.json({ error: "Failed to create subscription" }, { status: 500 });
  }
}
