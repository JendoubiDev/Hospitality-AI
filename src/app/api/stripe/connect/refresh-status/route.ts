import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { refreshConnectStatusSchema } from "@/lib/validations";
import { deriveOnboardingStatus, accountToStatusInput } from "@/lib/stripe/connect";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

/**
 * Self-service Connect status refresh.
 *
 * Stripe's `account.updated` webhook is best-effort — signing-secret
 * rotations, endpoint URL drift, and transient delivery failures can leave
 * a freshly-onboarded host stuck at `onboarding_status='pending'` even
 * though `accounts.retrieve` shows them activated. The webhook handler at
 * /api/stripe/connect/webhook is correct in shape; this endpoint is the
 * reactive backstop the host hits from /manager/settings/payouts when the
 * UI thinks they're still mid-onboarding.
 *
 * Operates on `stripe_connect_accounts.id` (UUID) per host-account refactor.
 */
export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = refreshConnectStatusSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const ownership = await requireAccountOwnership(
      admin,
      parsed.data.accountId,
      user.id
    );
    if (!ownership.ok) {
      const status =
        ownership.code === "not_found"
          ? 404
          : ownership.code === "soft_deleted"
            ? 422
            : 403;
      return NextResponse.json({ error: ownership.code }, { status });
    }

    const account = await stripe.accounts.retrieve(
      ownership.account.stripe_account_id
    );
    const onboardingStatus = deriveOnboardingStatus(accountToStatusInput(account));

    const { error: updateErr } = await admin
      .from("stripe_connect_accounts")
      .update({
        charges_enabled: account.charges_enabled ?? false,
        payouts_enabled: account.payouts_enabled ?? false,
        onboarding_status: onboardingStatus,
        country: account.country ?? ownership.account.country,
        business_type: account.business_type ?? ownership.account.business_type,
      })
      .eq("id", ownership.account.id);
    if (updateErr) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    return NextResponse.json({
      accountId: ownership.account.stripe_account_id,
      chargesEnabled: account.charges_enabled ?? false,
      payoutsEnabled: account.payouts_enabled ?? false,
      onboardingStatus,
    });
  } catch (err) {
    console.error("[api/stripe/connect/refresh-status POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
