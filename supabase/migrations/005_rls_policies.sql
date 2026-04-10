-- ============================================================
-- RLS POLICIES — Row Level Security for multi-tenant isolation
-- ============================================================

-- Helper function: returns all property_ids the current user can access
CREATE OR REPLACE FUNCTION get_my_property_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  -- Properties where user is owner
  SELECT id FROM properties
  WHERE (settings->>'owner_user_id')::text = auth.uid()::text
  UNION
  -- Properties where user is a team member
  SELECT property_id FROM team_members
  WHERE auth_user_id = auth.uid() AND active = true
$$;

-- ============================================================
-- PROPERTIES
-- ============================================================
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "properties_select" ON properties;
CREATE POLICY "properties_select" ON properties FOR SELECT
USING (id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "properties_update" ON properties;
CREATE POLICY "properties_update" ON properties FOR UPDATE
USING (id IN (SELECT get_my_property_ids()));

-- ============================================================
-- ROOMS
-- ============================================================
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rooms_select" ON rooms;
CREATE POLICY "rooms_select" ON rooms FOR SELECT
USING (
  property_id IN (SELECT get_my_property_ids())
  OR
  -- Allow anon users to see rooms (for booking widget)
  auth.role() = 'anon'
);

DROP POLICY IF EXISTS "rooms_insert" ON rooms;
CREATE POLICY "rooms_insert" ON rooms FOR INSERT
WITH CHECK (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "rooms_update" ON rooms;
CREATE POLICY "rooms_update" ON rooms FOR UPDATE
USING (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "rooms_delete" ON rooms;
CREATE POLICY "rooms_delete" ON rooms FOR DELETE
USING (property_id IN (SELECT get_my_property_ids()));

-- ============================================================
-- BOOKINGS
-- ============================================================
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bookings_select" ON bookings;
CREATE POLICY "bookings_select" ON bookings FOR SELECT
USING (
  room_id IN (SELECT id FROM rooms WHERE property_id IN (SELECT get_my_property_ids()))
  OR auth.role() = 'anon'
);

DROP POLICY IF EXISTS "bookings_insert" ON bookings;
CREATE POLICY "bookings_insert" ON bookings FOR INSERT
WITH CHECK (true); -- Anyone can create a booking (guest widget)

DROP POLICY IF EXISTS "bookings_update" ON bookings;
CREATE POLICY "bookings_update" ON bookings FOR UPDATE
USING (room_id IN (SELECT id FROM rooms WHERE property_id IN (SELECT get_my_property_ids())));

-- ============================================================
-- GUESTS
-- ============================================================
ALTER TABLE guests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guests_select" ON guests;
CREATE POLICY "guests_select" ON guests FOR SELECT
USING (true); -- Guests are shared (no property_id column)

DROP POLICY IF EXISTS "guests_insert" ON guests;
CREATE POLICY "guests_insert" ON guests FOR INSERT
WITH CHECK (true); -- Anyone can create guest (booking widget)

DROP POLICY IF EXISTS "guests_update" ON guests;
CREATE POLICY "guests_update" ON guests FOR UPDATE
USING (true);

-- ============================================================
-- EXTRAS
-- ============================================================
ALTER TABLE extras ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "extras_select" ON extras;
CREATE POLICY "extras_select" ON extras FOR SELECT
USING (
  property_id IN (SELECT get_my_property_ids())
  OR auth.role() = 'anon'
);

DROP POLICY IF EXISTS "extras_insert" ON extras;
CREATE POLICY "extras_insert" ON extras FOR INSERT
WITH CHECK (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "extras_update" ON extras;
CREATE POLICY "extras_update" ON extras FOR UPDATE
USING (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "extras_delete" ON extras;
CREATE POLICY "extras_delete" ON extras FOR DELETE
USING (property_id IN (SELECT get_my_property_ids()));

-- ============================================================
-- TASKS
-- ============================================================
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tasks_select" ON tasks;
CREATE POLICY "tasks_select" ON tasks FOR SELECT
USING (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "tasks_insert" ON tasks;
CREATE POLICY "tasks_insert" ON tasks FOR INSERT
WITH CHECK (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "tasks_update" ON tasks;
CREATE POLICY "tasks_update" ON tasks FOR UPDATE
USING (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "tasks_delete" ON tasks;
CREATE POLICY "tasks_delete" ON tasks FOR DELETE
USING (property_id IN (SELECT get_my_property_ids()));

-- ============================================================
-- TEAM MEMBERS
-- ============================================================
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "team_select" ON team_members;
CREATE POLICY "team_select" ON team_members FOR SELECT
USING (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "team_insert" ON team_members;
CREATE POLICY "team_insert" ON team_members FOR INSERT
WITH CHECK (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "team_update" ON team_members;
CREATE POLICY "team_update" ON team_members FOR UPDATE
USING (property_id IN (SELECT get_my_property_ids()));

-- ============================================================
-- MESSAGES
-- ============================================================
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Keep existing anon policies for guest chat
DROP POLICY IF EXISTS "messages_auth_select" ON messages;
CREATE POLICY "messages_auth_select" ON messages FOR SELECT TO authenticated
USING (true); -- TODO: filter by property when messages get property_id

DROP POLICY IF EXISTS "messages_auth_insert" ON messages;
CREATE POLICY "messages_auth_insert" ON messages FOR INSERT TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "messages_auth_update" ON messages;
CREATE POLICY "messages_auth_update" ON messages FOR UPDATE TO authenticated
USING (true);

-- ============================================================
-- EXPENSES
-- ============================================================
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "expenses_select" ON expenses;
CREATE POLICY "expenses_select" ON expenses FOR SELECT
USING (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "expenses_insert" ON expenses;
CREATE POLICY "expenses_insert" ON expenses FOR INSERT
WITH CHECK (property_id IN (SELECT get_my_property_ids()));

-- ============================================================
-- PAYMENTS
-- ============================================================
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payments_select" ON payments;
CREATE POLICY "payments_select" ON payments FOR SELECT
USING (
  booking_id IN (
    SELECT b.id FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
  OR auth.role() = 'anon'
);
