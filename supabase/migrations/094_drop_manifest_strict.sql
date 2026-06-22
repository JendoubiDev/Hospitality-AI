-- 094_drop_manifest_strict.sql
-- The manifest_strict toggle was superseded by the manifest-completeness gate
-- (isBookingFullyReady) and the compliance gate. No code reads it after this PR.
ALTER TABLE bookings DROP COLUMN IF EXISTS manifest_strict;
