/**
 * Bedly application fee — the cut we keep on each guest booking processed
 * through Stripe Connect Express. Stripe routes the charge to the Host's
 * Connected Account and lifts `application_fee_amount` (in smallest
 * currency unit) back to the Bedly platform account.
 *
 * Configured via `STRIPE_APPLICATION_FEE_BPS` (server-side only — the
 * guest never sees this; it's an agreement between Bedly and the Host).
 * Launch default is 0 bps (no platform fee) while we're in the "prove
 * the product" phase; bump via env when we decide to monetize bookings.
 *
 * Units: basis points. 1 bps = 0.01%. 100 bps = 1%. 250 bps = 2.5%.
 */

const DEFAULT_FEE_BPS = 0;

/**
 * Read the platform fee in basis points from the environment. Clamps to
 * [0, 10000] (0%–100%) and falls back to the default for any invalid /
 * missing value, so a typo in the env can never produce a fee above
 * 100% or negative.
 */
export function getApplicationFeeBps(): number {
  const raw = process.env.STRIPE_APPLICATION_FEE_BPS;
  if (!raw) return DEFAULT_FEE_BPS;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 10000) return DEFAULT_FEE_BPS;
  return Math.floor(n);
}

/**
 * Compute the application fee for a given booking total.
 *
 * @param totalInSmallestUnit booking total in cents (EUR/CHF/GBP cents)
 * @param feeBps              fee in basis points; defaults to the env value
 * @returns fee in the same smallest unit; floored to avoid over-charging
 *
 * Returns 0 when fee is 0 bps or total is 0. Callers should OMIT the
 * `application_fee_amount` field on the PaymentIntent when this returns 0
 * rather than passing 0 — cleaner wire, same semantics.
 */
export function calculateApplicationFee(
  totalInSmallestUnit: number,
  feeBps: number = getApplicationFeeBps()
): number {
  if (feeBps <= 0 || totalInSmallestUnit <= 0) return 0;
  return Math.floor((totalInSmallestUnit * feeBps) / 10000);
}
