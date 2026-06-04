-- 093_compliance_submissions_manual_override.sql
-- Allow a 'manual_override' authority row: written when the host releases the
-- access code by hand, taking responsibility for registering guests. A success
-- row here satisfies the gate and stops the hourly retry.
ALTER TABLE compliance_submissions DROP CONSTRAINT IF EXISTS compliance_submissions_authority_check;
ALTER TABLE compliance_submissions ADD CONSTRAINT compliance_submissions_authority_check
  CHECK (authority IN ('alloggiati_web', 'ros1000', 'manual_override'));
