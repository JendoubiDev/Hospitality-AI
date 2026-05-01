-- Adds the two columns the Stripe reconciliation endpoint needs to re-fetch
-- a Checkout session when a webhook event is missed (issues #111, #114).
--
-- stripe_checkout_session_id — the cs_* id returned by sessions.create.
--   Persisted at session creation time in /api/stripe/checkout. Lets the
--   reconciliation endpoint look up the session by booking_ref → session
--   instead of doing metadata.booking_ref searches against Stripe.
--
-- stripe_account_id — the connected account the session was created on,
--   when Direct Charges is in effect. Direct Charges sessions can only be
--   retrieved with the same stripeAccount they were created on, so the
--   reconciler needs both ids. NULL for sessions created on the platform
--   (Bedly's own demo property without a Connect onboarded host).
--
-- No backfill: pre-existing bookings predate Direct Charges and should
-- continue to work via the main webhook path.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS stripe_checkout_session_id text,
  ADD COLUMN IF NOT EXISTS stripe_account_id text;

COMMENT ON COLUMN bookings.stripe_checkout_session_id IS
  'Stripe Checkout Session id (cs_*). Persisted at session creation; consumed by /api/bookings/[ref]/reconcile-stripe. NULL until the guest is sent to Stripe.';
COMMENT ON COLUMN bookings.stripe_account_id IS
  'Connected account the Checkout Session was created on, when Direct Charges is used. NULL for platform-account sessions.';

-- Index on session_id for fast lookup from the success-page reconciliation hit.
CREATE INDEX IF NOT EXISTS idx_bookings_stripe_session ON bookings (stripe_checkout_session_id) WHERE stripe_checkout_session_id IS NOT NULL;
