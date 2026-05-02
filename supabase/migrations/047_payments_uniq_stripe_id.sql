-- Defence-in-depth: ensure a single payments row per (booking, stripe_id, kind)
-- combination. Without this, an out-of-band status revert (e.g. SQL test)
-- followed by a reconcile re-run can insert a duplicate row for the same
-- Stripe PaymentIntent or refund, breaking SUM(amount) reports.

-- 1) Clean any existing duplicates first (keep oldest).
DELETE FROM payments WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (
      PARTITION BY booking_id, stripe_id, kind
      ORDER BY created_at
    ) AS rn
    FROM payments
    WHERE stripe_id IS NOT NULL
  ) t
  WHERE t.rn > 1
);

-- 2) Add a partial unique index. NULL stripe_id (legacy rows, scheduled
-- entries without a Stripe id yet) is allowed to repeat.
CREATE UNIQUE INDEX IF NOT EXISTS payments_booking_stripe_kind_uniq
  ON payments(booking_id, stripe_id, kind)
  WHERE stripe_id IS NOT NULL;
