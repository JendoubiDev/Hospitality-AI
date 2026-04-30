-- Setup-v2 native BE (#26): persist `bedrooms` for entire_unit properties.
-- The entire_unit branch of setupSchemaV2 collects both maxGuests AND
-- bedrooms — the first is capacity, the second is physical-layout info
-- a traveller actually cares about (2-bedroom villa vs studio for 4).
-- Nullable because room_by_room rooms don't use it (a B&B room is always
-- "one bedroom" by definition) and pre-v2 rows have no value to backfill.

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS bedrooms integer
    CHECK (bedrooms IS NULL OR (bedrooms > 0 AND bedrooms <= 50));

COMMENT ON COLUMN rooms.bedrooms IS
  'Physical bedroom count. Populated for entire_unit properties (apartment, villa, farm_stay). NULL for room_by_room (B&B, boutique hotel) rooms where the concept does not apply.';
