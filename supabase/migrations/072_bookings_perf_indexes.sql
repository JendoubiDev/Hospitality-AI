-- 072_bookings_perf_indexes.sql
--
-- Missing indexes identified by architecture review 2026-05-11.
-- Both support the most common query shapes on the bookings table:
--
-- 1. check_in+status: stats queries filter by date range with a status
--    exclusion (WHERE status != 'cancelled'). The partial index eliminates
--    cancelled rows from the index entirely — most queries never touch them.
--
-- 2. created_at DESC: the bookings list is always ordered by created_at DESC.
--    Without this index, Supabase does a full sequential scan + sort on every
--    bookings-list load.

CREATE INDEX IF NOT EXISTS idx_bookings_check_in_status
  ON bookings (check_in, status)
  WHERE status != 'cancelled';

CREATE INDEX IF NOT EXISTS idx_bookings_created_at_desc
  ON bookings (created_at DESC);
