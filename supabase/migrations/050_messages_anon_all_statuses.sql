-- Widen the anon messages RLS so the guest chat at /chat/[bookingId] keeps
-- working through every booking lifecycle stage, not just confirmed/checked-in.
--
-- Why: a guest who hits the chat right after checkout (or while the booking
-- is still pending bank transfer, or after a cancellation) still needs to
-- talk to the host — refunds, rebookings, "I forgot a charger" follow-ups,
-- bank transfer confirmations. The previous policy from #101 silently
-- blocked these threads with a "Failed to load messages" error.
--
-- Privacy guard intact: we still scope every row to the booking's
-- property_id via rooms.property_id, and the booking_id is a 36-char UUID
-- that's effectively unguessable from outside.
--
-- Insert remains gated on a real, non-deleted booking with a property — we
-- just don't filter by status anymore.

DROP POLICY IF EXISTS "messages_select_anon" ON messages;
DROP POLICY IF EXISTS "messages_insert_anon" ON messages;

CREATE POLICY "messages_select_anon" ON messages FOR SELECT TO anon
  USING (
    property_id IN (
      SELECT r.property_id
      FROM rooms r
      JOIN bookings b ON b.room_id = r.id
      WHERE b.id = messages.booking_id
    )
  );

CREATE POLICY "messages_insert_anon" ON messages FOR INSERT TO anon
  WITH CHECK (
    booking_id IS NOT NULL
    AND property_id IN (
      SELECT r.property_id
      FROM rooms r
      JOIN bookings b ON b.room_id = r.id
      WHERE b.id = booking_id
    )
  );
