-- ============================================================
-- SEED DATA — Casa Serena
-- ============================================================

-- Property
insert into properties (id, name, address, description) values (
  '00000000-0000-0000-0000-000000000001',
  'Casa Serena',
  'Via delle Rose 15, Toscana, Italy',
  'A charming boutique guesthouse nestled in the Tuscan hills, offering personalized hospitality and stunning olive grove views.'
);

-- Rooms
insert into rooms (property_id, name, type, price, max_guests, size_sqm, amenities, description, emoji) values
  ('00000000-0000-0000-0000-000000000001', 'Olive Suite', 'Double', 89, 2, 28,
   '{"Wi-Fi","A/C","Balcony","Mini Bar"}',
   'Sun-drenched suite with olive grove views and private balcony.', '🫒'),
  ('00000000-0000-0000-0000-000000000001', 'Lavender Room', 'Twin', 72, 2, 22,
   '{"Wi-Fi","A/C","Garden View"}',
   'Cozy twin room overlooking the lavender garden.', '💜'),
  ('00000000-0000-0000-0000-000000000001', 'Rosemary Loft', 'Family', 115, 4, 38,
   '{"Wi-Fi","A/C","Kitchenette","Terrace","Crib"}',
   'Spacious loft with kitchenette, perfect for families.', '🌿');

-- Extras
insert into extras (property_id, name, price, unit, icon) values
  ('00000000-0000-0000-0000-000000000001', 'Daily Breakfast', 12, 'person/night', '🥐'),
  ('00000000-0000-0000-0000-000000000001', 'Private Parking', 8, 'night', '🅿️'),
  ('00000000-0000-0000-0000-000000000001', 'Airport Transfer', 35, 'one-way', '🚐'),
  ('00000000-0000-0000-0000-000000000001', 'Late Check-out (2pm)', 20, 'flat', '🕐');
