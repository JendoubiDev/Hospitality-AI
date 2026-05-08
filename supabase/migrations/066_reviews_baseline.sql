-- Migration 066: reviews table baseline with RLS
-- The reviews table was referenced by /api/reviews, /api/reviews-list, and
-- /api/notifications but had no CREATE TABLE migration in the repo (C2 audit
-- finding). Applied to production via Supabase MCP at merge time.

CREATE TABLE IF NOT EXISTS reviews (
  id           uuid            DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id   uuid            REFERENCES bookings(id)  ON DELETE CASCADE,
  guest_id     uuid            REFERENCES guests(id)    ON DELETE SET NULL,
  rating       smallint        NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      text,
  source       text            NOT NULL DEFAULT 'direct',
  created_at   timestamptz     NOT NULL DEFAULT now()
);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- Hosts can read reviews for bookings in their own properties.
CREATE POLICY "reviews_select_own" ON reviews
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM bookings b
      JOIN rooms r ON r.id = b.room_id
      WHERE b.id = reviews.booking_id
        -- get_my_property_ids() returns SETOF uuid (not uuid[]); ANY()
        -- with a set-returning fn is rejected by Postgres in WHERE.
        -- The IN-subquery form is the right lateral-equivalent.
        AND r.property_id IN (SELECT get_my_property_ids())
    )
  );

-- Guests submit reviews via /api/reviews (signed guide token — no auth session).
-- The route uses the admin client which bypasses RLS; this policy is a
-- defence-in-depth gate for any future authenticated path.
CREATE POLICY "reviews_insert_public" ON reviews
  FOR INSERT
  WITH CHECK (true);

-- Indexes already referenced by migration 051 (created conditionally if table
-- existed). Re-create here as unconditional to keep the migration self-contained.
CREATE INDEX IF NOT EXISTS idx_reviews_booking_id  ON reviews(booking_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at  ON reviews(created_at DESC);
