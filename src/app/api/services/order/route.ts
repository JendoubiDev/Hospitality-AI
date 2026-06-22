import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";
import { notifySlack } from "@/lib/slack";
import { rateLimit } from "@/lib/rate-limit";

const orderSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  propertyName: z.string().max(200).optional().default(""),
  package: z.enum(["starter", "professional", "premium"]),
  domain: z.string().max(200).optional().default(""),
  styleNotes: z.string().max(2000).optional().default(""),
});

const PACKAGES = {
  starter: { name: "Starter Website", price: 29900, description: "1-page website + booking widget + SEO" },
  professional: { name: "Professional Website", price: 69900, description: "3-4 pages + gallery + custom branding" },
  premium: { name: "Premium Website", price: 129900, description: "5+ pages + multi-language + blog + onboarding call" },
} as const;

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = await rateLimit(`services-order:${ip}`, 5, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { name, email, propertyName, package: pkg, domain, styleNotes } = parsed.data;
    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Payments not configured" }, { status: 503 });
    }

    const supabase = createAdminClient();
    const pkgConfig = PACKAGES[pkg];
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    // Create order in DB
    const { data: order, error: dbError } = await supabase
      .from("website_orders")
      .insert({
        name,
        email,
        property_name: propertyName,
        package: pkg,
        domain,
        style_notes: styleNotes,
        status: "pending",
      })
      .select("id")
      .single();

    if (dbError) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: email,
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: pkgConfig.name,
              description: pkgConfig.description,
            },
            unit_amount: pkgConfig.price,
          },
          quantity: 1,
        },
      ],
      metadata: {
        order_id: order.id,
        package: pkg,
        type: "website_order",
      },
      success_url: `${baseUrl}/services/success?order=${order.id}`,
      cancel_url: `${baseUrl}/services?cancelled=true`,
    });

    notifySlack(`Website order: ${pkg} package by ${name} (${email})`, "payment");

    return NextResponse.json({ url: session.url, orderId: order.id });
  } catch (err) {
    console.error("[api/services/order]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
