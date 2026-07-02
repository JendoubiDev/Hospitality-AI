import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

/**
 * Disconnect a host's Stripe Connect account from Bedly.
 * Soft-deletes the row (hidden from the UI, which filters `deleted_at is null`)
 * and detaches it from any property the caller owns, so future payments stop
 * routing there. The Stripe Express account itself is left intact on Stripe —
 * disconnecting from Bedly is reversible; deleting the Stripe account is not.
 * Ownership + MFA gated (mirrors the create endpoint).
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { user } = auth;
    const { id } = await params;

    const admin = createAdminClient();
    const ownership = await requireAccountOwnership(admin, id, user.id);
    if (!ownership.ok) {
      const status = ownership.code === "forbidden" ? 403 : 404;
      return NextResponse.json({ error: ownership.code }, { status });
    }
    const account = ownership.account;

    // Detach from any property the caller owns that points at this account —
    // both the FK link and the legacy denormalised columns.
    const { data: detached, error: detachErr } = await admin
      .from("properties")
      .update({
        stripe_connect_account_id: null,
        stripe_account_id: null,
        stripe_charges_enabled: false,
        stripe_payouts_enabled: false,
        stripe_onboarding_status: null,
      })
      .eq("owner_user_id", user.id)
      .or(`stripe_connect_account_id.eq.${id},stripe_account_id.eq.${account.stripe_account_id}`)
      .select("id");
    if (detachErr) {
      console.error("[stripe-connect accounts DELETE] detach failed:", detachErr);
      return NextResponse.json({ error: "Failed to detach account" }, { status: 500 });
    }

    const { error: delErr } = await admin
      .from("stripe_connect_accounts")
      .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", id);
    if (delErr) {
      console.error("[stripe-connect accounts DELETE] soft-delete failed:", delErr);
      return NextResponse.json({ error: "Failed to disconnect account" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, detachedProperties: detached?.length ?? 0 });
  } catch (err) {
    console.error("[api/stripe/connect/accounts/[id] DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
