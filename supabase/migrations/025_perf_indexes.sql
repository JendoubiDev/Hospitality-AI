-- =============================================
-- Migration 019: Performance indexes
-- Stripe webhook looks up properties by stripe_customer_id on every
-- invoice.* event. The column was added in 013 without an index, so
-- each lookup was a seq-scan.
-- =============================================

CREATE INDEX IF NOT EXISTS idx_properties_stripe_customer_id
  ON properties (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;
