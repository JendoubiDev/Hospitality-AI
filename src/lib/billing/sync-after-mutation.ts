import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncSubscriptionQuantity } from "@/lib/stripe/sync-quantity";
import { buildSyncDeps } from "@/lib/stripe/sync-deps";

/**
 * Best-effort: after a room/property mutation, reconcile the owner's per_unit
 * subscription quantity. No-ops for legacy owners (buildSyncDeps → null) and
 * when Stripe/flag are off. NEVER throws — the DB mutation is the source of
 * truth; a Stripe hiccup must not roll it back (a reconcile backstop is a later
 * concern). Gated by NEW_BILLING_ENABLED so it's fully inert in production.
 */
export async function syncAfterMutation(ownerUserId: string): Promise<void> {
  if (process.env.NEW_BILLING_ENABLED !== "true") return;
  try {
    const stripe = getStripe();
    if (!stripe) return;
    const admin = createAdminClient();
    await syncSubscriptionQuantity(ownerUserId, stripe, buildSyncDeps(admin, stripe, ownerUserId));
  } catch (err) {
    console.error("[syncAfterMutation]", err);
    Sentry.captureException(err, { extra: { context: "syncAfterMutation", ownerUserId } });
  }
}
