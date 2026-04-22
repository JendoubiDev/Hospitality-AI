-- Setup-v2: persist property_type + booking_model on properties.
-- Needed to unblock PATCH /api/properties/[id] (post-setup type change) and
-- native v2 handling in /api/setup (flatten step in src/lib/api/setup.ts goes
-- away once BE parses setupSchemaV2 directly).
--
-- Backfill: existing rows default to ('bnb', 'room_by_room'), which matches
-- the pre-v2 "Casa Galati / multi-room B&B" assumption. FE types.ts already
-- treats these as non-nullable (no optional handling needed after this lands).

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS property_type text NOT NULL DEFAULT 'bnb'
    CHECK (property_type IN ('bnb','boutique_hotel','apartment','villa','farm_stay','other')),
  ADD COLUMN IF NOT EXISTS booking_model text NOT NULL DEFAULT 'room_by_room'
    CHECK (booking_model IN ('entire_unit','room_by_room'));

COMMENT ON COLUMN properties.property_type IS
  'Airbnb-style category for filtering + widget layout. Settable from setup wizard and Settings → Property.';
COMMENT ON COLUMN properties.booking_model IS
  'entire_unit: one synthetic "Entire place" room; room_by_room: multi-room B&B. Switching requires no active bookings — enforced in PATCH /api/properties/[id].';
