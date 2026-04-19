-- =============================================
-- Migration 020: guest_documents lockdown + booking overlap prevention
--   1. Revoke anon SELECT/UPDATE on guest_documents (PII breach in 002).
--      All legitimate access goes through the API (admin client after
--      token validation in src/lib/actions/verification.ts and
--      /api/documents/signed-url).
--   2. Add an exclusion constraint on bookings to prevent double-booking
--      the same room/date range under concurrent inserts.
-- =============================================

-- ---------- 1. guest_documents: revoke anon access ----------
DROP POLICY IF EXISTS "guest_verify" ON guest_documents;
DROP POLICY IF EXISTS "guest_update" ON guest_documents;

-- No anon policy => anon is blocked (service_role bypasses RLS for API routes).

-- ---------- 2. bookings: prevent concurrent double-bookings ----------
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_no_overlap'
  ) THEN
    BEGIN
      ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
        EXCLUDE USING gist (
          room_id WITH =,
          daterange(check_in, check_out, '[)') WITH &&
        )
        WHERE (status IN ('pending', 'confirmed', 'checked-in'));
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'Skipping bookings_no_overlap (existing conflicts?): %', SQLERRM;
    END;
  END IF;
END $$;
