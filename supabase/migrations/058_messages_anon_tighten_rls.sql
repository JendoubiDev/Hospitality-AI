-- 058_messages_anon_tighten_rls.sql
-- Block anon INSERT on fully-cancelled bookings.
-- Guests with checked-out, pending, or confirmed bookings may still message
-- (refund follow-ups, bank transfer confirmations, rebooking queries).
-- SELECT stays wide so guests can see their message history even after cancellation.

DROP POLICY IF EXISTS "messages_insert_anon" ON messages;

CREATE POLICY "messages_insert_anon" ON messages FOR INSERT TO anon
  WITH CHECK (
    booking_id IS NOT NULL
    AND property_id IN (
      SELECT r.property_id
      FROM rooms r
      JOIN bookings b ON b.room_id = r.id
      WHERE b.id = booking_id
        AND b.status <> 'cancelled'
    )
  );
