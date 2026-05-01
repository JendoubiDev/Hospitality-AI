-- #85 Phase 1 (Option A): track adults vs children on every booking.
-- Family-oriented hosts (Nadia, near Leolandia) need this for bed setup,
-- breakfast count, and future tassa di soggiorno automation (Italian
-- municipalities exempt under-12s in most cases).
--
-- Phase 1 is intentionally minimal: just two integers. Age bands
-- (Phase 2) and per-child ages with discount pricing (Phase 3) are
-- tracked separately in Notion and won't ship before public launch.

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS adults integer NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS children integer NOT NULL DEFAULT 0;

ALTER TABLE bookings
  ADD CONSTRAINT bookings_guest_count CHECK (adults >= 1 AND children >= 0);

COMMENT ON COLUMN bookings.adults IS
  'Number of adult guests (>= 1). Default 2 covers the most common case (couple).';
COMMENT ON COLUMN bookings.children IS
  'Number of children under 12 (>= 0). No age breakdown in Phase 1 — see Notion spec for Phase 2 (age bands) and Phase 3 (per-child ages).';
