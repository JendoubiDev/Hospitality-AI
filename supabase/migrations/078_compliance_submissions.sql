-- Compliance submission audit log (epic #216 PR C).
-- One row per per-booking, per-authority SOAP call. Replaces the
-- properties.alloggiati_submitted_at/ref columns which tracked only the
-- *last* submission per property — not per booking, not retryable.
--
-- authority values: 'alloggiati_web' | 'ros1000'
-- submission_ref: receipt ID returned by the authority API
-- error_message: last SOAP error if the submission failed
-- success: TRUE only when the SOAP call returned OK
--
-- Idempotency: callers check for an existing successful row before calling
-- the SOAP endpoint so a network retry cannot double-submit.

CREATE TABLE IF NOT EXISTS compliance_submissions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id     uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  property_id    uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  authority      text NOT NULL CHECK (authority IN ('alloggiati_web', 'ros1000')),
  submitted_at   timestamptz NOT NULL DEFAULT now(),
  submission_ref text,
  error_message  text,
  success        boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- Fast lookup: "has booking X been successfully submitted to authority Y?"
CREATE UNIQUE INDEX IF NOT EXISTS idx_compliance_submissions_success
  ON compliance_submissions (booking_id, authority)
  WHERE success = true;

-- Listing submissions for a property (manager compliance dashboard)
CREATE INDEX IF NOT EXISTS idx_compliance_submissions_property
  ON compliance_submissions (property_id, created_at DESC);

ALTER TABLE compliance_submissions ENABLE ROW LEVEL SECURITY;

-- Only property owner can read their submissions; admin client bypasses RLS.
CREATE POLICY "compliance_submissions_owner_select" ON compliance_submissions
  FOR SELECT TO authenticated
  USING (
    property_id IN (
      SELECT id FROM properties WHERE owner_user_id = auth.uid()
    )
  );

-- No direct insert/update from authenticated clients — only service_role.
CREATE POLICY "compliance_submissions_deny_write" ON compliance_submissions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Clean up the now-redundant per-property columns added in migration 077.
-- Per-booking tracking in compliance_submissions is the canonical record.
ALTER TABLE properties
  DROP COLUMN IF EXISTS alloggiati_submitted_at,
  DROP COLUMN IF EXISTS alloggiati_submission_ref;
