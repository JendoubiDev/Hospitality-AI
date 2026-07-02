import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

/**
 * Mint a one-time Stripe Express Dashboard login link so the host can reach
 * their payments, payouts and balance directly. Express accounts have no
 * standalone stripe.com login — this link is the only way in. Ownership-checked;
 * only works once onboarding is complete (charges_enabled).
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stripe = getStripe();
    if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;
    const { id } = await params;

    const admin = createAdminClient();
    const ownership = await requireAccountOwnership(admin, id, user.id);
    if (!ownership.ok) {
      const status =
        ownership.code === "not_found" ? 404
        : ownership.code === "soft_deleted" ? 422
        : 403;
      return NextResponse.json({ error: ownership.code }, { status });
    }

    // createLoginLink only works for Express accounts that finished onboarding.
    // For incomplete ones the host should resume onboarding instead.
    if (!ownership.account.charges_enabled) {
      return NextResponse.json({ error: "onboarding_incomplete" }, { status: 409 });
    }

    const link = await stripe.accounts.createLoginLink(ownership.account.stripe_account_id);
    return NextResponse.json({ url: link.url });
  } catch (err) {
    console.error("[api/stripe/connect/accounts/[id]/login-link POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
