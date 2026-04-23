import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { getOnboardingLinkSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = getOnboardingLinkSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { propertyId, returnUrl, refreshUrl } = parsed.data;

    // Pin allowed Account Link hosts to our own origins. Stripe requires
    // absolute URLs, so a lax implementation could let a caller redirect
    // the host anywhere after onboarding — small risk, but cheap to close.
    const ALLOWED_ORIGINS = [
      "https://bedly.io",
      "https://staging.bedly.io",
      "http://localhost:3000",
    ];
    const originAllowed = (u: string) =>
      ALLOWED_ORIGINS.some((origin) => u === origin || u.startsWith(origin + "/"));
    if (!originAllowed(returnUrl) || !originAllowed(refreshUrl)) {
      return NextResponse.json({ error: "Invalid return/refresh URL" }, { status: 400 });
    }

    const admin = createAdminClient();

    const { data: property, error: fetchErr } = await admin
      .from("properties")
      .select("id, owner_user_id, stripe_account_id")
      .eq("id", propertyId)
      .maybeSingle();
    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }
    if (property.owner_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (!property.stripe_account_id) {
      // No Connect account yet — the FE must hit create-account first.
      // Returning 409 (rather than auto-creating here) keeps the two
      // operations orthogonal and forces the caller to surface the right
      // state machine transition.
      return NextResponse.json(
        { error: "Property has no Stripe Connect account. Call create-account first." },
        { status: 409 }
      );
    }

    // Account Links are short-lived (minutes). The FE must redirect
    // immediately and never cache the URL. `refresh_url` is where Stripe
    // sends the host if the link expires mid-onboarding; `return_url` is
    // the post-completion destination.
    const link = await stripe.accountLinks.create({
      account: property.stripe_account_id,
      type: "account_onboarding",
      refresh_url: refreshUrl,
      return_url: returnUrl,
    });

    return NextResponse.json({
      url: link.url,
      // Stripe returns expires_at as a Unix timestamp (seconds).
      expiresAt: new Date(link.expires_at * 1000).toISOString(),
    });
  } catch (err) {
    console.error("[api/stripe/connect/onboarding-link POST]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
