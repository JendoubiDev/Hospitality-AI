import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildPerUnitLineItems } from "@/lib/stripe/per-unit-checkout";
import { loadOwnerBillingBasis } from "@/lib/stripe/primary-country";
import { buildMigrationItems } from "@/lib/stripe/migrate-items";
import { writeOwnerSubscriptionState } from "@/lib/stripe/owner-subscription-state";
import { auditLog } from "@/lib/audit-log";

/**
 * Opt-in endpoint: converts a legacy paying host's flat Stripe subscription
 * to per-unit IN PLACE (same subscription/customer/billing anchor). Idempotent
 * — 409 if any of the owner's properties are already on billing_model
 * "per_unit". Only enabled behind NEW_BILLING_ENABLED.
 */
export async function POST() {
  if (process.env.NEW_BILLING_ENABLED !== "true") {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }
  const auth = await requireAuth({ requireMfa: true });
  if (auth.error) return auth.error;
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });

  const admin = createAdminClient();
  const { data: props } = await admin
    .from("properties")
    .select("billing_model, settings")
    .eq("owner_user_id", auth.user.id)
    .is("archived_at", null);
  const rows = (props ?? []) as { billing_model: string; settings: Record<string, unknown> | null }[];
  if (rows.some((p) => p.billing_model === "per_unit")) {
    return NextResponse.json({ error: "Already on the new pricing." }, { status: 409 });
  }
  const subId = rows.map((p) => p.settings?.stripe_subscription_id as string | undefined).find(Boolean);
  if (!subId) return NextResponse.json({ error: "No active subscription to migrate." }, { status: 409 });

  try {
    const basis = await loadOwnerBillingBasis(admin, auth.user.id);
    const sub = await stripe.subscriptions.retrieve(subId);
    const interval = (sub.items.data[0]?.price?.recurring?.interval === "year" ? "year" : "month") as "month" | "year";
    // In-place migration keeps the SAME subscription — Stripe cannot mix
    // currencies within one subscription. Use the existing sub's currency (a
    // legacy sub is EUR-only), NOT the geo-derived one, or the update throws.
    const currency = (sub.items.data[0]?.price?.currency === "chf" ? "chf" : "eur") as "eur" | "chf";
    const built = await buildPerUnitLineItems(stripe, {
      properties: basis.properties, units: basis.units, interval, currency,
    });
    if (built.requiresEnterprise) {
      return NextResponse.json({ error: "Your size requires Enterprise.", requiresEnterprise: true }, { status: 409 });
    }
    const items = buildMigrationItems(sub.items.data.map((i) => ({ id: i.id })), built.lineItems);
    await stripe.subscriptions.update(subId, {
      items,
      metadata: { ...sub.metadata, user_id: auth.user.id, plan: "pro", billing_model: "per_unit" },
      proration_behavior: "create_prorations",
    });
    await writeOwnerSubscriptionState(admin, auth.user.id, {
      settingsPatch: { plan: "pro", billing_model: "per_unit", stripe_subscription_id: subId },
      columnPatch: { plan: "pro", billing_model: "per_unit" },
    });
    auditLog({ action: "billing.migrate", userId: auth.user.id, resourceType: "subscription", resourceId: subId, metadata: { monthly: built.monthly, currency } });
    return NextResponse.json({ ok: true, monthly: built.monthly, currency });
  } catch (err) {
    console.error("[migrate-to-per-unit]", err);
    Sentry.captureException(err, { extra: { context: "migrate-to-per-unit", userId: auth.user.id } });
    return NextResponse.json({ error: "Migration failed." }, { status: 500 });
  }
}
