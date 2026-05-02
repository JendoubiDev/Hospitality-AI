-- Allow 'refund' as a payment kind so reconcile-stripe can persist refund
-- rows when Direct Charges refunds bypass the (Connect) webhook handler.
-- Refund rows are stored with negative amount so SUM(amount) per booking
-- equals net paid.

ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_kind_check;

ALTER TABLE payments
  ADD CONSTRAINT payments_kind_check
  CHECK (kind = ANY (ARRAY['full', 'deposit', 'balance', 'refund']));

COMMENT ON COLUMN payments.kind IS
  'Payment kind: full | deposit | balance | refund. Refund rows store amount as negative.';
