-- Bank transfer (IBAN) payment option
-- Guests can reserve now, pay via bank transfer within N days; manager confirms manually.

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS pending_payment_method text,   -- 'bank_transfer' | 'on_arrival' | NULL
  ADD COLUMN IF NOT EXISTS payment_due_at timestamptz,     -- auto-cancel deadline
  ADD COLUMN IF NOT EXISTS payment_receipt_url text;       -- storage path to uploaded receipt

COMMENT ON COLUMN bookings.pending_payment_method IS
  'Non-Stripe payment channel picked by the guest. Requires manager confirmation.';
COMMENT ON COLUMN bookings.payment_due_at IS
  'When a pending payment must arrive by. After this timestamp, a cron cancels the booking.';
COMMENT ON COLUMN bookings.payment_receipt_url IS
  'Supabase Storage path to the transfer receipt uploaded by the guest (optional).';

-- Kind constraint for the new channel
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'bookings' AND constraint_name = 'bookings_pending_payment_method_check'
  ) THEN
    ALTER TABLE bookings
      ADD CONSTRAINT bookings_pending_payment_method_check
      CHECK (pending_payment_method IS NULL OR pending_payment_method IN ('bank_transfer', 'on_arrival'));
  END IF;
END $$;

-- Index for the auto-cancel cron
CREATE INDEX IF NOT EXISTS idx_bookings_payment_due
  ON bookings (payment_due_at)
  WHERE status = 'pending' AND payment_due_at IS NOT NULL;
