import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { createConnectAccountSchema } from "@/lib/validations";
import { deriveOnboardingStatus, accountToStatusInput } from "@/lib/stripe/connect";
import { loadHostAccounts } from "@/lib/stripe/connect-accounts";

function isStripePlatformProfileError(err: unknown) {
  const e = err as { message?: string; raw?: { message?: string; requestId?: string } };
  const message = e.raw?.message ?? e.message ?? "";
  return message.includes("complete your platform profile to use Connect");
}

function stripeRequestId(err: unknown) {
  const e = err as { requestId?: string; raw?: { requestId?: string } };
  return e.raw?.requestId ?? e.requestId;
}

export async function GET(_request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const admin = createAdminClient();
    const accounts = await loadHostAccounts(admin, auth.user.id);
    return NextResponse.json({ accounts });
  } catch (err) {
    console.error("[api/stripe/connect/accounts GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { user } = auth;

    const parsed = createConnectAccountSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    // propertyId on the schema is a transitional shim (see validations.ts);
    // this route is host-scoped — we never read it here. Property→account
    // link happens via the separate /properties/:id/attach endpoint.
    const { country = "IT", label } = parsed.data;

    let account: Stripe.Account;
    try {
      account = await stripe.accounts.create({
        type: "express",
        country,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_type: "individual",
        metadata: {
          owner_user_id: user.id,
        },
      });
    } catch (err) {
      if (isStripePlatformProfileError(err)) {
        const requestId = stripeRequestId(err);
        console.error(
          "[stripe-connect accounts POST] Bedly Stripe platform profile incomplete",
          { requestId }
        );
        return NextResponse.json(
          {
            error:
              "Bedly's Stripe Connect platform profile is incomplete. Complete the Stripe Connect platform questionnaire before live owner onboarding can start.",
            code: "stripe_platform_profile_incomplete",
            requestId,
          },
          { status: 424 }
        );
      }
      throw err;
    }

    const onboardingStatus = deriveOnboardingStatus(accountToStatusInput(account));
    const admin = createAdminClient();

    const { data: inserted, error: insertErr } = await admin
      .from("stripe_connect_accounts")
      .insert({
        owner_user_id: user.id,
        stripe_account_id: account.id,
        country: account.country ?? country,
        business_type: account.business_type ?? "individual",
        label: label ?? "Conto principale",
        charges_enabled: account.charges_enabled ?? false,
        payouts_enabled: account.payouts_enabled ?? false,
        onboarding_status: onboardingStatus,
      })
      .select("*")
      .single();

    if (insertErr || !inserted) {
      console.error(
        `[stripe-connect accounts POST] Account ${account.id} created on Stripe but DB insert failed:`,
        insertErr
      );
      return NextResponse.json(
        { error: "Failed to persist Stripe account" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      id: inserted.id,
      accountId: account.id,
      onboardingStatus,
    });
  } catch (err) {
    console.error("[api/stripe/connect/accounts POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
