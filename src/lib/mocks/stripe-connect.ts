import { z } from "zod";
import {
  createConnectAccountSchema,
  getOnboardingLinkSchema,
} from "@/lib/validations";
import type {
  CreateConnectAccountResponse,
  GetOnboardingLinkResponse,
  StripeAccountSummary,
} from "@/lib/supabase/types";

/**
 * Mock client for the Stripe Connect Express endpoints (migration 032 + BE
 * owner: Ali). Mirrors the future `src/lib/api/stripe-connect.ts` signature
 * so the FE can build the onboarding step + Settings payout card against
 * mocks while Ali ships the real endpoints in parallel.
 *
 * Swap rule at integration time: find/replace the import path from
 * `@/lib/mocks/stripe-connect` to `@/lib/api/stripe-connect`. No call-site
 * changes expected.
 */

// Small artificial delay so FE spinners/skeletons are exercised during dev.
function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Simulate POST /api/stripe/connect/create-account.
 *
 * Validates client-side against the shared Zod schema so shape drift is
 * caught in dev before the real endpoint ever sees it. Returns a fake
 * account id — any FE code that stores this id must treat it as opaque
 * (never parse / pattern-match).
 */
export async function createConnectAccount(
  params: z.infer<typeof createConnectAccountSchema>
): Promise<CreateConnectAccountResponse> {
  const parsed = createConnectAccountSchema.safeParse(params);
  if (!parsed.success) {
    throw new Error(
      `Invalid payload: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`
    );
  }
  await sleep(400);
  return {
    accountId: `acct_mock_${Date.now().toString(36)}`,
    onboardingStatus: "pending",
  };
}

/**
 * Simulate POST /api/stripe/connect/onboarding-link. The real endpoint
 * returns a Stripe-hosted URL; the mock returns a harmless placeholder so
 * the FE can wire the redirect without blowing up on an invalid URL in dev.
 * Expiry set 10 minutes out to mirror Stripe's actual Account Link TTL.
 */
export async function getOnboardingLink(
  params: z.infer<typeof getOnboardingLinkSchema>
): Promise<GetOnboardingLinkResponse> {
  const parsed = getOnboardingLinkSchema.safeParse(params);
  if (!parsed.success) {
    throw new Error(
      `Invalid payload: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`
    );
  }
  await sleep(400);
  return {
    url: "https://connect.stripe.com/setup/s/mock_link_dev_only",
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  };
}

/**
 * Simulate a read of the account summary off the property row. In real life
 * the FE will pull this from `GET /api/properties/[id]` (which BE extends
 * in phase 1.2 to include the four stripe_* columns). The mock lets the
 * Settings card render a realistic "pending" state during dev.
 */
export async function getAccountSummary(propertyId: string): Promise<StripeAccountSummary> {
  if (!propertyId) throw new Error("propertyId required");
  await sleep(200);
  return {
    accountId: null,
    onboardingStatus: "not_started",
    chargesEnabled: false,
    payoutsEnabled: false,
  };
}
