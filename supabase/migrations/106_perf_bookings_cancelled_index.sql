-- Migration 106: Partial index for cancelled-booking notifications (P-M5)
-- The notifications bell query runs:
--   SELECT ... FROM bookings WHERE status = 'cancelled' AND updated_at >= now()-7d
-- idx_bookings_status covers (status) only; updated_at was unindexed.
--
-- bookings.updated_at exists in production via dashboard drift (the notifications
-- route already relies on it) but was never in a migration. This migration is
-- self-contained: it ensures the column + auto-update trigger exist before
-- indexing, so it is correct whether or not the column is already present.

-- 1. Ensure column exists (no-op if drift already added it)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- 2. Backfill any NULLs from created_at (defensive; column is NOT NULL so this is belt-and-suspenders)
UPDATE bookings SET updated_at = created_at WHERE updated_at IS NULL;

-- 3. Auto-maintain updated_at on every row change
CREATE OR REPLACE FUNCTION public.tg_bookings_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_set_updated_at ON bookings;
CREATE TRIGGER bookings_set_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION public.tg_bookings_updated_at();

-- 4. Partial index covering the notifications query
CREATE INDEX IF NOT EXISTS idx_bookings_cancelled_updated
  ON bookings (updated_at DESC)
  WHERE status = 'cancelled';
