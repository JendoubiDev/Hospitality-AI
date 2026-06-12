-- Migration 093: Tighten reviews INSERT RLS (M-5)
-- Previous: WITH CHECK (true) — anyone could insert arbitrary reviews
-- Fix: require a real booking_id that has a valid check_out in the past.
-- The route still uses the admin client (bypasses RLS), so existing behavior
-- is unchanged. This blocks any unauthenticated or anon direct PostgREST call
-- from inserting fake reviews.

DROP POLICY IF EXISTS "reviews_insert_public" ON reviews;

CREATE POLICY "reviews_insert_public" ON reviews
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.id = reviews.booking_id
        AND b.check_out <= CURRENT_DATE
        AND b.status IN ('confirmed', 'checked_out', 'completed')
    )
  );
