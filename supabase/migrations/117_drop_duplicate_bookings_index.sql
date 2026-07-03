-- P2 / audit D-14: drop the redundant duplicate index on bookings.
--
-- `idx_bookings_room_dates` (migration 001) and `idx_bookings_room_dates_all`
-- (migration 051) are byte-identical: both btree (room_id, check_in, check_out),
-- non-unique, no predicate. Two identical indexes are pure write-amplification
-- (every booking insert/update maintains both) + wasted space on the busiest
-- table; the planner only ever uses one. Drop the later duplicate;
-- `idx_bookings_room_dates` covers the same queries.
--
-- NOTE (latent, out of scope here): migration 023 tried to redefine
-- idx_bookings_room_dates as a PARTIAL index (WHERE status IN
-- 'confirmed'/'checked-in'/'pending') via CREATE INDEX IF NOT EXISTS, but the
-- name was already taken by 001's full index, so 023 silently no-op'd — the
-- intended partial index was never created. Rebuilding it as partial needs
-- query-plan analysis; not done here (D-14 is only the duplicate drop).

DROP INDEX IF EXISTS idx_bookings_room_dates_all;
