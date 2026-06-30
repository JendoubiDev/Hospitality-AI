-- Migration 108: block the anon role from reading rooms.access_info (audit A-1)
--
-- The anon RLS policies on rooms (public_read_rooms: active=true; rooms_select:
-- "... OR auth.role()='anon'") let anyone holding the public anon key read EVERY
-- room cross-tenant — including access_info (door/keypad codes, instructions,
-- photos). Confirmed live-exploitable in production via the public key that ships
-- in the browser bundle.
--
-- No anon client reads rooms in our app (the public widget reads room data through
-- admin-client server routes: /api/rooms, /api/property/public, /api/availability;
-- the manager uses the authenticated role). So we revoke anon's TABLE-level SELECT
-- grant and re-grant every column EXCEPT access_info. A column-level REVOKE alone
-- is a no-op while a table-level grant exists, hence the revoke-then-regrant.
--
-- Already applied to staging + production as an emergency hotfix; this tracks it
-- for fresh-DB/restore reproducibility. Idempotent.
REVOKE SELECT ON public.rooms FROM anon;
GRANT SELECT (
  id, property_id, name, type, price, max_guests, size_sqm, amenities, photos,
  description, emoji, active, created_at, bedrooms, base_guests, extra_adult_fee,
  child_fee, child_free_under_age, weekend_price, weekend_days, unit_kind, bathrooms
) ON public.rooms TO anon;
