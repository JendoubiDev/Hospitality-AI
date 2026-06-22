-- #62: remove legacy hardcoded demo fixture and add is_demo flag

-- FK-ordered deletion of the legacy fixture property
-- (00000000-0000-0000-0000-000000000001 was the old hardcoded demo seed)
DO $$ BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'reviews') THEN
    DELETE FROM reviews
      WHERE booking_id IN (
        SELECT b.id FROM bookings b
        JOIN rooms r ON b.room_id = r.id
        WHERE r.property_id = '00000000-0000-0000-0000-000000000001'
      );
  END IF;
END $$;

DELETE FROM messages
  WHERE property_id = '00000000-0000-0000-0000-000000000001';

DELETE FROM tasks
  WHERE property_id = '00000000-0000-0000-0000-000000000001';

DELETE FROM payments
  WHERE booking_id IN (
    SELECT b.id FROM bookings b
    JOIN rooms r ON b.room_id = r.id
    WHERE r.property_id = '00000000-0000-0000-0000-000000000001'
  );

DELETE FROM bookings
  WHERE room_id IN (
    SELECT id FROM rooms WHERE property_id = '00000000-0000-0000-0000-000000000001'
  );

DELETE FROM extras
  WHERE property_id = '00000000-0000-0000-0000-000000000001';

DELETE FROM rooms
  WHERE property_id = '00000000-0000-0000-0000-000000000001';

DELETE FROM properties
  WHERE id = '00000000-0000-0000-0000-000000000001';

-- Add is_demo flag so demo properties created by /api/demo/create are identifiable
-- and can be cleaned up by the cron job
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
