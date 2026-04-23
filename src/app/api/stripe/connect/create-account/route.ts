import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { createConnectAccountSchema } from "@/lib/validations";
import { deriveAccountCountry, deriveOnboardingStatus, accountToStatusInput } from "@/lib/stripe/connect";

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = createConnectAccountSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { propertyId } = parsed.data;

    const admin = createAdminClient();

    // Owner-only: only the host who owns this property can create a Connect
    // account for it. Team-members must not be able to bind a random Stripe
    // account to their employer's booking widget.
    const { data: property, error: fetchErr } = await admin
      .from("properties")
      .select("id, owner_user_id, address, stripe_account_id, stripe_onboarding_status")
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

    // Idempotency: Stripe charges us if we create+abandon accounts, and each
    // account has a perpetual presence in the platform's account list. If we
    // already have one on file, return it and let the host resume onboarding
    // via the Account Link endpoint.
    if (property.stripe_account_id) {
      return NextResponse.json({
        accountId: property.stripe_account_id,
        onboardingStatus: property.stripe_onboarding_status,
      });
    }

    const country = deriveAccountCountry(property.address);

    // Express accounts: Stripe hosts the onboarding UI, collects KYC, and
    // handles identity verification. Bedly pays the platform fee; Host pays
    // Stripe's per-transaction fee. `capabilities` must be declared up front
    // — card_payments + transfers are the minimum for a marketplace that
    // settles directly to the Host.
    const account = await stripe.accounts.create({
      type: "express",
      country,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: "individual",
      metadata: {
        property_id: propertyId,
        owner_user_id: user.id,
      },
    });

    const onboardingStatus = deriveOnboardingStatus(accountToStatusInput(account));

    const { error: updateErr } = await admin
      .from("properties")
      .update({
        stripe_account_id: account.id,
        stripe_onboarding_status: onboardingStatus,
        stripe_charges_enabled: account.charges_enabled ?? false,
        stripe_payouts_enabled: account.payouts_enabled ?? false,
      })
      .eq("id", propertyId);
    if (updateErr) {
      // Stripe account was created but we couldn't persist it. This is the
      // worst failure mode — the host will hit create-account again and we'd
      // create a duplicate without the stripe_account_id guard. Log loudly;
      // support can manually reconcile via the property_id metadata tag.
      console.error(
        `[stripe-connect create-account] Account ${account.id} created but DB update failed for property ${propertyId}:`,
        updateErr
      );
      return NextResponse.json({ error: "Failed to persist Stripe account" }, { status: 500 });
    }

    return NextResponse.json({
      accountId: account.id,
      onboardingStatus,
    });
  } catch (err) {
    console.error("[api/stripe/connect/create-account POST]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
