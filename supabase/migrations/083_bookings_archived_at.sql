-- 083_bookings_archived_at.sql
-- Add soft-delete (archive) support to bookings.
-- Archived bookings remain in the DB for audit/legal/fiscal reasons
-- (Alloggiati Web, ROS, Stripe payment records) but are hidden from
-- the default Manager list view.
--
-- RLS note: the existing bookings_update policy (migration 005, restored
-- in 024_rls_isolation_restore) is row-scoped via room_id → property,
-- not column-scoped. It already authorises any UPDATE the property owner
-- issues, including writes to archived_at. No policy change required —
-- verified by reading 005, 023, 024 ahead of this migration.

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;

-- Partial index optimises the default list query path
-- (.is("archived_at", null)) — keeps the index small (only active rows)
-- and avoids a table scan for hosts with thousands of archived rows.
CREATE INDEX IF NOT EXISTS idx_bookings_archived_at
  ON bookings(archived_at)
  WHERE archived_at IS NULL;

COMMENT ON COLUMN bookings.archived_at IS
  'When the host archived this booking. NULL = active in lists. Soft delete only — never DELETE archived rows automatically.';
