-- 092_bookings_compliance_alert.sql
-- Dedup marker for the host "compliance submission failed" alert. Stamped on
-- first failure during a release attempt; cleared on success / manual override
-- so the hourly retry does not re-alert every tick.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS compliance_alert_sent_at timestamptz;
