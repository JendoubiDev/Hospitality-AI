import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { getOnboardingLinkSchema } from "@/lib/validations";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

const ALLOWED_ORIGINS = [
  "https://bedly.io",
  "https://staging.bedly.io",
  "http://localhost:3000",
];
const originAllowed = (u: string) =>
  ALLOWED_ORIGINS.some((origin) => u === origin || u.startsWith(origin + "/"));

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = getOnboardingLinkSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { accountId, propertyId, returnUrl, refreshUrl } = parsed.data;

    if (!accountId) {
      // Caller provided only the legacy propertyId — we no longer translate.
      // The migration to host-scoped accounts (refactor T9) deprecates the
      // propertyId entry point. UI must call /api/stripe/connect/accounts to
      // pick a target account, then pass its id here.
      const hint = propertyId
        ? "accountId required — propertyId is no longer supported. Call GET /api/stripe/connect/accounts and pass the chosen account's id."
        : "accountId required.";
      return NextResponse.json({ error: hint }, { status: 400 });
    }

    if (!originAllowed(returnUrl) || !originAllowed(refreshUrl)) {
      return NextResponse.json({ error: "Invalid return/refresh URL" }, { status: 400 });
    }

    const admin = createAdminClient();
    const ownership = await requireAccountOwnership(admin, accountId, user.id);
    if (!ownership.ok) {
      const status =
        ownership.code === "not_found" ? 404
        : ownership.code === "soft_deleted" ? 422
        : 403;
      return NextResponse.json({ error: ownership.code }, { status });
    }

    const link = await stripe.accountLinks.create({
      account: ownership.account.stripe_account_id,
      type: "account_onboarding",
      refresh_url: refreshUrl,
      return_url: returnUrl,
    });

    return NextResponse.json({
      url: link.url,
      expiresAt: new Date(link.expires_at * 1000).toISOString(),
    });
  } catch (err) {
    console.error("[api/stripe/connect/onboarding-link POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
