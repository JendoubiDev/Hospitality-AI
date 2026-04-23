-- Stripe Connect Express — payment flow (Phase 2 of the migration).
-- Tracks the PaymentIntent created on Bedly's platform account with
-- `transfer_data.destination = property.stripe_account_id`, plus the
-- application fee Bedly keeps on each booking.
--
-- Columns added to bookings:
--   stripe_payment_intent_id — the pi_* returned by Stripe when the
--                              booking's PaymentIntent is created. Unique
--                              so webhook idempotency can key on it.
--                              Nullable: pending / bank-transfer bookings
--                              may never reach a PI.
--   stripe_transfer_group   — optional grouping key for multi-party
--                              payments. Not used by the single-host
--                              default flow; reserved for future splits
--                              (e.g. a property with multiple owners).
--   application_fee_amount  — fee Bedly keeps, in the smallest currency
--                              unit (cents). Stored for audit + stats.
--                              Nullable for pre-Connect bookings and any
--                              zero-fee flows where we omit the field.
--
-- All fields nullable. No default on application_fee_amount so we can
-- distinguish "unset" (pre-Connect) from "0" (explicitly zero-fee).

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id text UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_transfer_group text,
  ADD COLUMN IF NOT EXISTS application_fee_amount integer;

COMMENT ON COLUMN bookings.stripe_payment_intent_id IS
  'Stripe PaymentIntent id (pi_*). NULL for pending / bank-transfer bookings. UNIQUE for webhook idempotency.';
COMMENT ON COLUMN bookings.stripe_transfer_group IS
  'Stripe transfer group id, when multi-party payments are needed. NULL for the single-host default flow.';
COMMENT ON COLUMN bookings.application_fee_amount IS
  'Bedly application fee in smallest currency unit (cents). NULL for pre-Connect bookings or zero-fee flows.';
