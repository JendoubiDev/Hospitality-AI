import Stripe from "stripe";

/**
 * Guard against live Stripe keys leaking into non-production deploys.
 *
 * Staging (the `main` branch) runs as a Vercel *Preview* deploy. If a
 * `sk_live_` key is configured there, Stripe Connect onboarding silently
 * creates REAL platform accounts (issue #234). We'd rather fail loudly than
 * touch live Stripe from anywhere that isn't production.
 *
 * Throws only on the dangerous combination; plain local `next dev`
 * (VERCEL_ENV undefined) is left untouched so it never blocks local work.
 */
export function assertSafeStripeKey(
  key: string | undefined,
  vercelEnv = process.env.VERCEL_ENV,
) {
  if (!key) return;
  const isLive = key.startsWith("sk_live_");
  const isNonProdVercel = vercelEnv === "preview" || vercelEnv === "development";
  if (isLive && isNonProdVercel) {
    throw new Error(
      `Refusing to use a live Stripe key (sk_live_) in VERCEL_ENV="${vercelEnv}". ` +
        `Set a test key (sk_test_) for the Preview scope — see issue #234.`,
    );
  }
}

export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    return null;
  }
  assertSafeStripeKey(process.env.STRIPE_SECRET_KEY);
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-03-25.dahlia",
  });
}
