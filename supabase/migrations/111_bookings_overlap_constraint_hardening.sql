-- Migration 111: ensure bookings_no_overlap exists, without the silent skip (C-3)
--
-- Migration 026 created the bookings_no_overlap EXCLUDE constraint inside a
-- BEGIN/EXCEPTION WHEN others THEN RAISE NOTICE 'Skipping' block. On any env that
-- already held overlapping rows at apply time it silently skipped — which is
-- exactly what happened on staging (prod + fresh CI DBs got it; staging did not).
-- Silent skip = invisible loss of the only direct-overbooking guard.
--
-- This re-asserts the constraint with an idempotent guard but NO exception
-- swallow: it's a no-op where the constraint already exists, and HARD-FAILS
-- (propagates the error) if creation is impossible because real overlapping rows
-- exist — so the problem surfaces instead of hiding. Staging's pre-existing test
-- overlaps were resolved before this migration was applied there.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_no_overlap'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_no_overlap
      EXCLUDE USING gist (
        room_id WITH =,
        daterange(check_in, check_out, '[)') WITH &&
      ) WHERE (status IN ('pending', 'confirmed', 'checked-in'));
  END IF;
END $$;
