-- #101: scope anon messages RLS to the booking's property
-- Replaces the open USING (true) / WITH CHECK (true) policies that allowed
-- any anon client to read or insert any message row regardless of property.

DROP POLICY IF EXISTS "messages_select_anon" ON messages;
DROP POLICY IF EXISTS "messages_insert_anon" ON messages;

-- Anon SELECT: only messages that belong to the same property as the booking
CREATE POLICY "messages_select_anon" ON messages FOR SELECT TO anon
  USING (
    property_id IN (
      SELECT r.property_id
      FROM rooms r
      JOIN bookings b ON b.room_id = r.id
      WHERE b.id = messages.booking_id
        AND b.status IN ('confirmed', 'checked-in')
    )
  );

-- Anon INSERT: only allow guest messages tied to an active booking at that property
CREATE POLICY "messages_insert_anon" ON messages FOR INSERT TO anon
  WITH CHECK (
    booking_id IS NOT NULL
    AND property_id IN (
      SELECT r.property_id
      FROM rooms r
      JOIN bookings b ON b.room_id = r.id
      WHERE b.id = booking_id
        AND b.status IN ('confirmed', 'checked-in')
    )
  );
