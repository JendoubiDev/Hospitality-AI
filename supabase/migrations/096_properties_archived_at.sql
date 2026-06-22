-- 096_properties_archived_at.sql
-- Soft-delete / archive flag for properties. Set when a host deletes their
-- account while fiscal/compliance records must be retained (the property is
-- kept, ownerless + archived, so its legally-required bookings/payments/
-- compliance rows survive). Mirrors bookings.archived_at (migration 083).
ALTER TABLE properties ADD COLUMN IF NOT EXISTS archived_at timestamptz;
