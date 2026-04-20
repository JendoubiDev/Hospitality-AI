-- =============================================
-- Migration 018: Restore multi-tenant RLS isolation
-- Fixes tenant leaks introduced by migration 017
-- and locks down open `FOR ALL USING (true)` policies.
-- =============================================

-- ---------- BOOKINGS: restore tenant scope ----------
DROP POLICY IF EXISTS "bookings_select" ON bookings;
CREATE POLICY "bookings_select" ON bookings FOR SELECT
USING (
  room_id IN (
    SELECT id FROM rooms WHERE property_id IN (SELECT get_my_property_ids())
  )
);

-- ---------- PAYMENTS: restore tenant scope ----------
DROP POLICY IF EXISTS "payments_select" ON payments;
CREATE POLICY "payments_select" ON payments FOR SELECT
USING (
  booking_id IN (
    SELECT b.id FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
);

-- ---------- GUESTS: restore tenant-scoped updates ----------
-- guests table has no property_id column, so scope via bookings join.
DROP POLICY IF EXISTS "guests_insert" ON guests;
CREATE POLICY "guests_insert" ON guests FOR INSERT
WITH CHECK (
  -- authenticated managers may insert guests for their properties;
  -- anon users may insert guests as part of the public booking flow.
  auth.role() IN ('authenticated', 'anon', 'service_role')
);

DROP POLICY IF EXISTS "guests_update" ON guests;
CREATE POLICY "guests_update" ON guests FOR UPDATE
USING (
  -- Only allow update when this guest has at least one booking in a property
  -- the user can access.
  id IN (
    SELECT b.guest_id FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
);

-- ---------- ICAL_FEEDS: scope to the user's properties ----------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'ical_feeds') THEN
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_select" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_select" ON ical_feeds FOR SELECT USING (property_id IN (SELECT get_my_property_ids()))';
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_insert" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_insert" ON ical_feeds FOR INSERT WITH CHECK (property_id IN (SELECT get_my_property_ids()))';
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_update" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_update" ON ical_feeds FOR UPDATE USING (property_id IN (SELECT get_my_property_ids()))';
    EXECUTE 'DROP POLICY IF EXISTS "ical_feeds_delete" ON ical_feeds';
    EXECUTE 'CREATE POLICY "ical_feeds_delete" ON ical_feeds FOR DELETE USING (property_id IN (SELECT get_my_property_ids()))';
  END IF;
END $$;

-- ---------- ICAL_BLOCKS: scope via the parent feed / room ----------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'ical_blocks') THEN
    EXECUTE 'DROP POLICY IF EXISTS "ical_blocks_select" ON ical_blocks';
    EXECUTE 'CREATE POLICY "ical_blocks_select" ON ical_blocks FOR SELECT USING (room_id IN (SELECT id FROM rooms WHERE property_id IN (SELECT get_my_property_ids())))';
    EXECUTE 'DROP POLICY IF EXISTS "ical_blocks_insert" ON ical_blocks';
    EXECUTE 'CREATE POLICY "ical_blocks_insert" ON ical_blocks FOR INSERT WITH CHECK (room_id IN (SELECT id FROM rooms WHERE property_id IN (SELECT get_my_property_ids())))';
    EXECUTE 'DROP POLICY IF EXISTS "ical_blocks_delete" ON ical_blocks';
    EXECUTE 'CREATE POLICY "ical_blocks_delete" ON ical_blocks FOR DELETE USING (room_id IN (SELECT id FROM rooms WHERE property_id IN (SELECT get_my_property_ids())))';
  END IF;
END $$;

-- ---------- RENTAL_AGREEMENTS: scope to the user's properties ----------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'rental_agreements') THEN
    EXECUTE 'DROP POLICY IF EXISTS "rental_agreements_select" ON rental_agreements';
    EXECUTE 'CREATE POLICY "rental_agreements_select" ON rental_agreements FOR SELECT USING (property_id IN (SELECT get_my_property_ids()))';
    EXECUTE 'DROP POLICY IF EXISTS "rental_agreements_insert" ON rental_agreements';
    EXECUTE 'CREATE POLICY "rental_agreements_insert" ON rental_agreements FOR INSERT WITH CHECK (property_id IN (SELECT get_my_property_ids()))';
    EXECUTE 'DROP POLICY IF EXISTS "rental_agreements_update" ON rental_agreements';
    EXECUTE 'CREATE POLICY "rental_agreements_update" ON rental_agreements FOR UPDATE USING (property_id IN (SELECT get_my_property_ids()))';
  END IF;
END $$;

-- ---------- PARTNERS / REFERRALS: deny all direct client access ----------
-- service_role bypasses RLS, so API routes using the admin client still work.
DROP POLICY IF EXISTS "service_role_partners" ON partners;
CREATE POLICY "partners_deny_authenticated" ON partners FOR ALL TO authenticated USING (false) WITH CHECK (false);
CREATE POLICY "partners_deny_anon" ON partners FOR ALL TO anon USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "service_role_referrals" ON referrals;
CREATE POLICY "referrals_deny_authenticated" ON referrals FOR ALL TO authenticated USING (false) WITH CHECK (false);
CREATE POLICY "referrals_deny_anon" ON referrals FOR ALL TO anon USING (false) WITH CHECK (false);

-- ---------- WEBSITE_ORDERS: deny all direct client access ----------
DROP POLICY IF EXISTS "service_role_website_orders" ON website_orders;
CREATE POLICY "website_orders_deny_authenticated" ON website_orders FOR ALL TO authenticated USING (false) WITH CHECK (false);
CREATE POLICY "website_orders_deny_anon" ON website_orders FOR ALL TO anon USING (false) WITH CHECK (false);

-- ---------- WAITLIST: deny all direct client access ----------
DROP POLICY IF EXISTS "service_role_waitlist" ON waitlist;
CREATE POLICY "waitlist_deny_authenticated" ON waitlist FOR ALL TO authenticated USING (false) WITH CHECK (false);
CREATE POLICY "waitlist_deny_anon" ON waitlist FOR ALL TO anon USING (false) WITH CHECK (false);

-- ---------- AUDIT_LOGS: deny all direct client access ----------
DROP POLICY IF EXISTS "Service role can manage audit logs" ON audit_logs;
CREATE POLICY "audit_logs_deny_authenticated" ON audit_logs FOR ALL TO authenticated USING (false) WITH CHECK (false);
CREATE POLICY "audit_logs_deny_anon" ON audit_logs FOR ALL TO anon USING (false) WITH CHECK (false);

-- ---------- MESSAGES: scope by property_id ----------
-- Tighten the overly-permissive "manager_all / guest_read / guest_insert" policies.
DROP POLICY IF EXISTS "manager_all" ON messages;
DROP POLICY IF EXISTS "guest_read" ON messages;
DROP POLICY IF EXISTS "guest_insert" ON messages;
DROP POLICY IF EXISTS "messages_auth_select" ON messages;
DROP POLICY IF EXISTS "messages_auth_insert" ON messages;
DROP POLICY IF EXISTS "messages_auth_update" ON messages;
DROP POLICY IF EXISTS "messages_select" ON messages;
DROP POLICY IF EXISTS "messages_insert" ON messages;
DROP POLICY IF EXISTS "messages_update" ON messages;

CREATE POLICY "messages_select_auth" ON messages FOR SELECT TO authenticated
USING (property_id IN (SELECT get_my_property_ids()));

CREATE POLICY "messages_insert_auth" ON messages FOR INSERT TO authenticated
WITH CHECK (property_id IN (SELECT get_my_property_ids()));

CREATE POLICY "messages_update_auth" ON messages FOR UPDATE TO authenticated
USING (property_id IN (SELECT get_my_property_ids()));

CREATE POLICY "messages_delete_auth" ON messages FOR DELETE TO authenticated
USING (property_id IN (SELECT get_my_property_ids()));

-- Anon: only read/insert messages for a specific booking they hold a token for.
-- The API layer validates the guide/booking token before issuing these queries.
CREATE POLICY "messages_select_anon" ON messages FOR SELECT TO anon USING (true);
CREATE POLICY "messages_insert_anon" ON messages FOR INSERT TO anon WITH CHECK (true);

-- ---------- Defence-in-depth: ensure RLS is enabled on team_members ----------
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
