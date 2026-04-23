-- Stripe Connect Express: host becomes merchant of record.
-- Migrates Bedly off the "guest pays Bedly's main Stripe account" flow
-- (which would be an unlicensed PSP under PSD2) to "guest pays Host's
-- Connected Account directly, Bedly takes an optional application fee".
--
-- Columns added to properties:
--   stripe_account_id        — the acct_* returned by Stripe at account
--                              creation. Unique so we never double-map.
--                              Nullable: a property exists before its host
--                              completes Connect.
--   stripe_onboarding_status — local cache of the Express onboarding state,
--                              kept in sync by the account.updated webhook.
--                              Source of truth is still Stripe; this is here
--                              for fast reads + gating the booking widget.
--   stripe_charges_enabled   — mirrors stripe account.charges_enabled. False
--                              means the account can't accept payments yet.
--   stripe_payouts_enabled   — mirrors stripe account.payouts_enabled. False
--                              means charges can be accepted but funds won't
--                              leave Stripe to the host's bank.
--
-- Both booleans default false so a pre-Connect property can't accept bookings
-- by accident if the FE booking gate is ever bypassed.

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS stripe_account_id text UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_onboarding_status text
    NOT NULL DEFAULT 'not_started'
    CHECK (stripe_onboarding_status IN (
      'not_started',
      'pending',
      'requires_action',
      'completed',
      'restricted'
    )),
  ADD COLUMN IF NOT EXISTS stripe_charges_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_payouts_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN properties.stripe_account_id IS
  'Stripe Connected Account id (acct_*). NULL until the host starts Connect onboarding.';
COMMENT ON COLUMN properties.stripe_onboarding_status IS
  'Local cache of Express onboarding state. Synced from Stripe via the account.updated webhook.';
COMMENT ON COLUMN properties.stripe_charges_enabled IS
  'Mirrors stripe account.charges_enabled. Booking widget must refuse to create a PaymentIntent when false.';
COMMENT ON COLUMN properties.stripe_payouts_enabled IS
  'Mirrors stripe account.payouts_enabled. Charges can succeed with this false, but host will not receive funds until resolved.';
