-- ============================================================
-- SECURITY FIXES — Migration 012
-- ============================================================
-- Addresses the following vulnerabilities:
--   C-02: Drop manager_all USING(true) policies that defeat tenant isolation
--   C-06: Fix guest_documents anon access (any anon can read all passports)
--   C-07: Restrict payments INSERT to service_role only
--   C-08: Prevent malicious future bookings that block rooms indefinitely
--   C-13: Enforce availability via trigger (function existed, trigger was missing)
--   H-04: Add missing foreign key indexes
--
-- Verification: run after applying to confirm no dangerous policies remain:
--
--   SELECT schemaname, tablename, policyname
--   FROM pg_policies
--   WHERE policyname IN ('manager_all', 'guest_verify', 'guest_update')
--   ORDER BY tablename;
--
-- Expected result: 0 rows
-- ============================================================


-- ============================================================
-- C-02: Drop manager_all policies from 001_initial_schema.sql
-- ============================================================
-- These blanket FOR ALL TO authenticated USING(true) policies were created
-- in migration 001 as placeholders. Migration 005 added proper tenant-scoped
-- policies but PostgreSQL OR-combines permissive policies — USING(true) wins
-- every check, meaning every authenticated user can read/write all tenants.
-- The scoped policies from migrations 005/007 remain in place.

DROP POLICY IF EXISTS "manager_all" ON properties;
DROP POLICY IF EXISTS "manager_all" ON rooms;
DROP POLICY IF EXISTS "manager_all" ON guests;
DROP POLICY IF EXISTS "manager_all" ON extras;
DROP POLICY IF EXISTS "manager_all" ON bookings;
DROP POLICY IF EXISTS "manager_all" ON payments;
DROP POLICY IF EXISTS "manager_all" ON tasks;
DROP POLICY IF EXISTS "manager_all" ON expenses;


-- ============================================================
-- C-06: Fix guest_documents anon access
-- ============================================================
-- Migration 002 created guest_verify (anon SELECT USING true) and
-- guest_update (anon UPDATE USING true) — any anonymous user could read
-- all passport scans and overwrite any document. Migration 007 partially
-- cleaned this up but left OR auth.role() = 'anon' in guest_docs_select.
-- All guest document access must go through the API layer (service_role).

DROP POLICY IF EXISTS "guest_verify"                  ON guest_documents;
DROP POLICY IF EXISTS "guest_update"                  ON guest_documents;
DROP POLICY IF EXISTS "manager_all"                   ON guest_documents;
DROP POLICY IF EXISTS "guest_docs_select"             ON guest_documents;
DROP POLICY IF EXISTS "guest_docs_insert"             ON guest_documents;
DROP POLICY IF EXISTS "guest_docs_update"             ON guest_documents;

-- Explicitly deny all anon access
CREATE POLICY "guest_docs_deny_anon" ON guest_documents
  FOR ALL TO anon
  USING (false);

-- Authenticated managers can only access documents for their own properties
CREATE POLICY "guest_docs_select" ON guest_documents
  FOR SELECT TO authenticated
  USING (
    booking_id IN (
      SELECT b.id FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      WHERE r.property_id IN (SELECT get_my_property_ids())
    )
  );

CREATE POLICY "guest_docs_update" ON guest_documents
  FOR UPDATE TO authenticated
  USING (
    booking_id IN (
      SELECT b.id FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      WHERE r.property_id IN (SELECT get_my_property_ids())
    )
  );

CREATE POLICY "guest_docs_delete" ON guest_documents
  FOR DELETE TO authenticated
  USING (
    booking_id IN (
      SELECT b.id FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      WHERE r.property_id IN (SELECT get_my_property_ids())
    )
  );

-- Direct client inserts are denied; uploads go through API (service_role)
CREATE POLICY "guest_docs_insert_deny_client" ON guest_documents
  FOR INSERT TO authenticated
  WITH CHECK (false);


-- ============================================================
-- C-07: Restrict payments INSERT to service_role only
-- ============================================================
-- Migration 007 set payments_insert WITH CHECK(true), allowing any
-- authenticated user to insert a fake payment with status='succeeded'
-- for any booking, bypassing Stripe entirely. Payments must only be
-- created by the Stripe webhook handler (service_role bypasses RLS).

DROP POLICY IF EXISTS "payments_insert" ON payments;

CREATE POLICY "payments_insert_deny_client" ON payments
  FOR INSERT TO authenticated
  WITH CHECK (false);

CREATE POLICY "payments_insert_deny_anon" ON payments
  FOR INSERT TO anon
  WITH CHECK (false);


-- ============================================================
-- C-08: Prevent malicious/malformed future bookings
-- ============================================================
-- Migration 005 set bookings_insert WITH CHECK(true), meaning any user
-- could create bookings for any room, with any date range (including
-- check_out: 2099-12-31 to permanently block a room). We add DB-level
-- CHECK constraints and a proper tenant-scoped INSERT policy.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'bookings' AND constraint_name = 'bookings_dates_order'
  ) THEN
    ALTER TABLE bookings
      ADD CONSTRAINT bookings_dates_order CHECK (check_in < check_out);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'bookings' AND constraint_name = 'bookings_checkout_max_future'
  ) THEN
    ALTER TABLE bookings
      ADD CONSTRAINT bookings_checkout_max_future
        CHECK (check_out <= CURRENT_DATE + INTERVAL '2 years');
  END IF;
END $$;

-- Replace the open INSERT policy with a tenant-scoped one
DROP POLICY IF EXISTS "bookings_insert" ON bookings;

CREATE POLICY "bookings_insert" ON bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    room_id IN (
      SELECT id FROM rooms
      WHERE property_id IN (SELECT get_my_property_ids())
    )
  );

-- Guest widget inserts go through the API (service_role), deny direct anon inserts
CREATE POLICY "bookings_insert_deny_anon" ON bookings
  FOR INSERT TO anon
  WITH CHECK (false);


-- ============================================================
-- C-13: Enforce room availability via trigger
-- ============================================================
-- check_room_availability() has existed since migration 001 but was never
-- called automatically. Without a trigger, any INSERT can overlap an existing
-- confirmed booking. This trigger fires BEFORE INSERT and raises an exception
-- if the room is already occupied for the requested date range.

CREATE OR REPLACE FUNCTION validate_booking_availability()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT check_room_availability(NEW.room_id, NEW.check_in, NEW.check_out) THEN
    RAISE EXCEPTION 'Room not available for the selected dates';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS booking_availability_check ON bookings;

CREATE TRIGGER booking_availability_check
  BEFORE INSERT ON bookings
  FOR EACH ROW EXECUTE FUNCTION validate_booking_availability();


-- ============================================================
-- H-04: Add missing foreign key indexes
-- ============================================================
-- These FK columns lacked indexes, causing sequential scans on hot-path
-- joins (messages per booking, team members per user, etc.).

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bookings_guest_id
  ON bookings(guest_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_messages_booking_id
  ON messages(booking_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_messages_guest_id
  ON messages(guest_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_team_members_auth_user_id
  ON team_members(auth_user_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_extras_property_id
  ON extras(property_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_expenses_property_id
  ON expenses(property_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tasks_property_id
  ON tasks(property_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_guest_documents_guest_id
  ON guest_documents(guest_id);
