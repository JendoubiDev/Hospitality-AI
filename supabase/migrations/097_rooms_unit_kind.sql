-- 097_rooms_unit_kind.sql
-- Unit inventory (spec docs/superpowers/specs/2026-06-05-unit-inventory-design.md).
-- unit_kind: 'room' = camera inside a hosted structure (B&B, hotel, farm stay);
--            'unit' = self-contained accommodation (apartment, villa, dependance).
-- Replaces properties.booking_model as the structural signal. booking_model is
-- deprecated in place (kept, not dropped — same approach as ros1000_*).

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS unit_kind text NOT NULL DEFAULT 'room'
  CHECK (unit_kind IN ('room', 'unit'));

-- Apartment listings conventionally show guests · bedrooms · bathrooms.
-- bedrooms already exists (migration 034, nullable).
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS bathrooms smallint;

-- Backfill: booking_model is the reliable signal — property_type is not,
-- because a villa can be room_by_room. All rows of entire_unit properties
-- (including the synthetic "Entire place" rows) become 'unit'.
UPDATE rooms r
SET unit_kind = 'unit'
FROM properties p
WHERE r.property_id = p.id
  AND p.booking_model = 'entire_unit';

COMMENT ON COLUMN rooms.unit_kind IS
  'room | unit. Structural signal for inventory; replaces properties.booking_model.';
COMMENT ON COLUMN rooms.bathrooms IS
  'Bathroom count for unit_kind=unit listings. NULL for plain rooms.';
COMMENT ON COLUMN properties.booking_model IS
  'DEPRECATED 2026-06 (spec 2026-06-05-unit-inventory): no code reads or writes this. Unit semantics live on rooms.unit_kind.';
