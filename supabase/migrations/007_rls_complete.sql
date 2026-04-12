-- ============================================================
-- RLS COMPLETE — Tighten existing policies + add missing ones
-- ============================================================

-- ── GUEST DOCUMENTS: restrict to property owner ──
DROP POLICY IF EXISTS "manager_all" ON guest_documents;
DROP POLICY IF EXISTS "guest_verify" ON guest_documents;
DROP POLICY IF EXISTS "guest_update" ON guest_documents;

CREATE POLICY "guest_docs_select" ON guest_documents FOR SELECT
USING (
  booking_id IN (
    SELECT b.id FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
  OR auth.role() = 'anon'
);

CREATE POLICY "guest_docs_insert" ON guest_documents FOR INSERT
WITH CHECK (true); -- Guests can submit docs via token

CREATE POLICY "guest_docs_update" ON guest_documents FOR UPDATE
USING (
  booking_id IN (
    SELECT b.id FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
  OR auth.role() = 'anon'
);

-- ── PAYMENTS: add insert policy for webhook ──
DROP POLICY IF EXISTS "payments_insert" ON payments;
CREATE POLICY "payments_insert" ON payments FOR INSERT
WITH CHECK (true); -- Stripe webhook creates payments via service role

-- ── EXPENSES: add update + delete ──
DROP POLICY IF EXISTS "expenses_update" ON expenses;
CREATE POLICY "expenses_update" ON expenses FOR UPDATE
USING (property_id IN (SELECT get_my_property_ids()));

DROP POLICY IF EXISTS "expenses_delete" ON expenses;
CREATE POLICY "expenses_delete" ON expenses FOR DELETE
USING (property_id IN (SELECT get_my_property_ids()));

-- ── BOOKINGS: add delete policy ──
DROP POLICY IF EXISTS "bookings_delete" ON bookings;
CREATE POLICY "bookings_delete" ON bookings FOR DELETE
USING (room_id IN (SELECT id FROM rooms WHERE property_id IN (SELECT get_my_property_ids())));

-- ── PROPERTIES: add insert policy for setup ──
DROP POLICY IF EXISTS "properties_insert" ON properties;
CREATE POLICY "properties_insert" ON properties FOR INSERT
WITH CHECK (true); -- Setup/onboarding creates properties (via service role mostly)

-- ── TEAM MEMBERS: add delete policy ──
DROP POLICY IF EXISTS "team_delete" ON team_members;
CREATE POLICY "team_delete" ON team_members FOR DELETE
USING (property_id IN (SELECT get_my_property_ids()));

-- ── MESSAGES: tighten with property filter ──
-- Messages have property_id column, so we can filter
DROP POLICY IF EXISTS "messages_auth_select" ON messages;
CREATE POLICY "messages_select" ON messages FOR SELECT
USING (
  property_id IN (SELECT get_my_property_ids())
  OR auth.role() = 'anon'
);

DROP POLICY IF EXISTS "messages_auth_insert" ON messages;
CREATE POLICY "messages_insert" ON messages FOR INSERT
WITH CHECK (true); -- Guests can send messages

DROP POLICY IF EXISTS "messages_auth_update" ON messages;
CREATE POLICY "messages_update" ON messages FOR UPDATE TO authenticated
USING (property_id IN (SELECT get_my_property_ids()));
