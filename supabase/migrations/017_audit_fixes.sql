-- =============================================
-- Migration 017: Audit Fixes (2026-04-19)
-- Fixes: RLS gaps, missing policies, schema additions
-- =============================================

-- 1. Fix bookings SELECT: Remove anonymous access
DROP POLICY IF EXISTS "bookings_select" ON bookings;
CREATE POLICY "bookings_select" ON bookings
  FOR SELECT USING (
    auth.role() = 'authenticated'
  );

-- 2. Fix payments SELECT: Remove anonymous access
DROP POLICY IF EXISTS "payments_select" ON payments;
CREATE POLICY "payments_select" ON payments
  FOR SELECT USING (
    auth.role() = 'authenticated'
  );

-- 3. Fix guests INSERT: Scope to authenticated + service_role only
DROP POLICY IF EXISTS "guests_insert" ON guests;
CREATE POLICY "guests_insert" ON guests
  FOR INSERT WITH CHECK (
    auth.role() = 'authenticated' OR auth.role() = 'service_role'
  );

-- 4. Fix guests UPDATE: Scope to authenticated only
DROP POLICY IF EXISTS "guests_update" ON guests;
CREATE POLICY "guests_update" ON guests
  FOR UPDATE USING (
    auth.role() = 'authenticated'
  );

-- 5. Add RLS policies for ical_feeds (RLS enabled but no policies exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'ical_feeds') THEN
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_select" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_select" ON ical_feeds FOR SELECT USING (auth.role() = ''authenticated'')';
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_insert" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_insert" ON ical_feeds FOR INSERT WITH CHECK (auth.role() = ''authenticated'')';
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_update" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_update" ON ical_feeds FOR UPDATE USING (auth.role() = ''authenticated'')';
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_delete" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_delete" ON ical_feeds FOR DELETE USING (auth.role() = ''authenticated'')';
  END IF;
END $$;

-- 6. Add RLS policies for ical_blocks
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'ical_blocks') THEN
    EXECUTE 'DROP POLICY IF EXISTS "ical_blocks_select" ON ical_blocks';
    EXECUTE 'CREATE POLICY "ical_blocks_select" ON ical_blocks FOR SELECT USING (auth.role() = ''authenticated'')';
    EXECUTE 'DROP POLICY IF EXISTS "ical_blocks_insert" ON ical_blocks';
    EXECUTE 'CREATE POLICY "ical_blocks_insert" ON ical_blocks FOR INSERT WITH CHECK (auth.role() = ''authenticated'')';
  END IF;
END $$;

-- 7. Add RLS policies for rental_agreements
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'rental_agreements') THEN
    EXECUTE 'DROP POLICY IF EXISTS "rental_agreements_select" ON rental_agreements';
    EXECUTE 'CREATE POLICY "rental_agreements_select" ON rental_agreements FOR SELECT USING (auth.role() = ''authenticated'')';
    EXECUTE 'DROP POLICY IF EXISTS "rental_agreements_insert" ON rental_agreements';
    EXECUTE 'CREATE POLICY "rental_agreements_insert" ON rental_agreements FOR INSERT WITH CHECK (auth.role() = ''authenticated'')';
    EXECUTE 'DROP POLICY IF EXISTS "rental_agreements_update" ON rental_agreements';
    EXECUTE 'CREATE POLICY "rental_agreements_update" ON rental_agreements FOR UPDATE USING (auth.role() = ''authenticated'')';
  END IF;
END $$;

-- 8. Add group_ref column to bookings (for multi-room bookings)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS group_ref TEXT;

-- 9. Add index on group_ref for multi-room booking queries
CREATE INDEX IF NOT EXISTS idx_bookings_group_ref ON bookings(group_ref) WHERE group_ref IS NOT NULL;

-- 10. Add index on bookings for availability checks (performance)
CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON bookings(room_id, check_in, check_out) WHERE status IN ('confirmed', 'checked-in', 'pending');
