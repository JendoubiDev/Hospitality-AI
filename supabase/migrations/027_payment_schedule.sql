-- Deposit + balance payment scheduling
-- See Notion: Bedly — Deposit & Balance Payments — Product Spec

-- 1. Bookings: snapshot the property's payment policy + Stripe customer/method
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS payment_policy_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_payment_method text;

COMMENT ON COLUMN bookings.payment_policy_snapshot IS
  'Immutable snapshot of property payment policy at booking time. Schema: { type, deposit_amount, balance_due_days_before_checkin, description }';
COMMENT ON COLUMN bookings.stripe_customer_id IS
  'Stripe Customer ID created on first deposit, reused for off-session balance charge';
COMMENT ON COLUMN bookings.stripe_payment_method IS
  'Stripe PaymentMethod ID saved after deposit success, used for off-session balance';

-- 2. Payments: extend with kind, due_at, retry tracking
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS due_at timestamptz,
  ADD COLUMN IF NOT EXISTS attempt_count int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS failure_reason text;

COMMENT ON COLUMN payments.kind IS 'full | deposit | balance';
COMMENT ON COLUMN payments.due_at IS 'When this payment should be charged. NULL for immediate (deposit at booking, full).';
COMMENT ON COLUMN payments.attempt_count IS 'Number of charge attempts (off-session retries).';

-- Add a kind constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'payments' AND constraint_name = 'payments_kind_check'
  ) THEN
    ALTER TABLE payments
      ADD CONSTRAINT payments_kind_check CHECK (kind IN ('full', 'deposit', 'balance'));
  END IF;
END $$;

-- Index for the cron query (find scheduled balance payments due)
CREATE INDEX IF NOT EXISTS idx_payments_scheduled_due
  ON payments (due_at)
  WHERE status = 'scheduled' AND due_at IS NOT NULL;

-- 3. Backfill: existing bookings get a 'full' payment policy snapshot
UPDATE bookings
SET payment_policy_snapshot = '{"type":"full","deposit_amount":0,"balance_due_days_before_checkin":0}'::jsonb
WHERE payment_policy_snapshot IS NULL;
