import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { deriveOnboardingStatus, accountToStatusInput } from "@/lib/stripe/connect";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Self-service Connect status refresh.
 *
 * Stripe's `account.updated` webhook is best-effort — signing-secret
 * rotations, endpoint URL drift, and transient delivery failures can leave
 * a freshly-onboarded host stuck at `stripe_onboarding_status='pending'`
 * even though `accounts.retrieve` shows them activated. The webhook handler
 * at /api/stripe/connect/webhook is correct in shape; this endpoint is the
 * reactive backstop the host hits from /manager/settings/payouts when the
 * UI thinks they're still mid-onboarding.
 *
 * Tracks #110.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAuth({ requireMfa: true });
  if (auth.error) return auth.error;

  // 6/min/user is generous for human use, restrictive enough to block any
  // accidental polling loop on the FE.
  const rl = await rateLimit(`connect-refresh:${auth.user.id}`, 6, 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  // Touch the request param to silence the unused-arg warning while keeping
  // the standard NextRequest signature for future header reads.
  void request;

  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  let propertyId: string;
  try {
    propertyId = await getPropertyId();
  } catch {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const supabase = createAdminClient();
  const { data: property } = await supabase
    .from("properties")
    .select("id, stripe_account_id")
    .eq("id", propertyId)
    .single();

  if (!property?.stripe_account_id) {
    return NextResponse.json(
      { error: "No Stripe account on this property" },
      { status: 400 }
    );
  }

  let account;
  try {
    account = await stripe.accounts.retrieve(property.stripe_account_id);
  } catch (err) {
    console.error("[connect-refresh] accounts.retrieve failed:", err);
    return NextResponse.json({ error: "Failed to query Stripe" }, { status: 502 });
  }

  const status = deriveOnboardingStatus(accountToStatusInput(account));

  const { error: updateErr } = await supabase
    .from("properties")
    .update({
      stripe_onboarding_status: status,
      stripe_charges_enabled: account.charges_enabled ?? false,
      stripe_payouts_enabled: account.payouts_enabled ?? false,
    })
    .eq("id", property.id);

  if (updateErr) {
    console.error("[connect-refresh] update failed:", updateErr);
    return NextResponse.json({ error: "Failed to update property" }, { status: 500 });
  }

  return NextResponse.json({
    refreshed: true,
    stripe_onboarding_status: status,
    stripe_charges_enabled: account.charges_enabled ?? false,
    stripe_payouts_enabled: account.payouts_enabled ?? false,
  });
}
