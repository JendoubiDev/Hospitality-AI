-- Late check-in tier pricing for properties (issue #171).
-- NULL = host hasn't enabled smart late check-in; flat extras keep working.
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS late_checkin_tiers jsonb;

-- Bookings: store selected arrival time and computed fee
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS expected_arrival_time time,
  ADD COLUMN IF NOT EXISTS late_checkin_fee numeric;

COMMENT ON COLUMN properties.late_checkin_tiers IS
  'Array of {from, to, fee} objects (24h HH:MM). NULL = feature disabled.';
COMMENT ON COLUMN bookings.expected_arrival_time IS
  'Guest-selected arrival time when late check-in tiers are active.';
COMMENT ON COLUMN bookings.late_checkin_fee IS
  'Late check-in fee applied at booking time, derived from property tiers.';
