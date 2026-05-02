-- Tiered per-occupancy pricing (Model C). Supplements the flat
-- rooms.price with optional per-guest surcharges so hosts can charge
-- different rates for solo / couple / family stays without shoving
-- everything into Extras.
--
-- All four columns NULLABLE so existing rooms are unaffected. When
-- base_guests is NULL the calculator falls through to the legacy
-- price × nights formula. Hosts opt-in by editing their room.
--
-- Schema:
--   base_guests           — guests included in the base price
--                           (typically 2 for matrimoniale).
--   extra_adult_fee       — per-night fee for each adult above
--                           base_guests. NULL = no surcharge possible.
--   child_fee             — per-night fee for each paying child.
--                           NULL = children always free.
--   child_free_under_age  — children below this age are free regardless
--                           of child_fee. NULL = all children pay
--                           child_fee (or always free if child_fee NULL).

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS base_guests INTEGER,
  ADD COLUMN IF NOT EXISTS extra_adult_fee NUMERIC,
  ADD COLUMN IF NOT EXISTS child_fee NUMERIC,
  ADD COLUMN IF NOT EXISTS child_free_under_age INTEGER;

ALTER TABLE rooms
  ADD CONSTRAINT rooms_base_guests_check
    CHECK (base_guests IS NULL OR (base_guests >= 1 AND base_guests <= 50));

ALTER TABLE rooms
  ADD CONSTRAINT rooms_extra_adult_fee_check
    CHECK (extra_adult_fee IS NULL OR extra_adult_fee >= 0);

ALTER TABLE rooms
  ADD CONSTRAINT rooms_child_fee_check
    CHECK (child_fee IS NULL OR child_fee >= 0);

ALTER TABLE rooms
  ADD CONSTRAINT rooms_child_free_under_age_check
    CHECK (child_free_under_age IS NULL OR (child_free_under_age >= 0 AND child_free_under_age <= 18));

COMMENT ON COLUMN rooms.base_guests IS 'Guests included in rooms.price. NULL = legacy flat pricing.';
COMMENT ON COLUMN rooms.extra_adult_fee IS 'Per-night fee per adult above base_guests. NULL = no adult surcharge.';
COMMENT ON COLUMN rooms.child_fee IS 'Per-night fee per paying child. NULL = children free.';
COMMENT ON COLUMN rooms.child_free_under_age IS 'Children below this age are free. NULL = no age threshold.';

-- Booking-side: how many of the booked `children` are below the room's
-- child_free_under_age threshold. Captured at booking time from the
-- widget sub-counter so we can display the breakdown later without
-- re-querying the room's policy at the time of booking.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS children_under_age_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE bookings
  ADD CONSTRAINT bookings_children_under_age_count_check
    CHECK (children_under_age_count >= 0 AND children_under_age_count <= children);

COMMENT ON COLUMN bookings.children_under_age_count IS
  'How many of the booked children are below the room''s child_free_under_age threshold (free). 0 if no threshold or all children paying.';
