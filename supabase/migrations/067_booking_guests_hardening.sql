-- 067_booking_guests_hardening.sql
--
-- Hardens the booking_guests table against two classes of bugs found
-- in the PR #197 review:
--
-- 1. parent_guest_id ON DELETE SET NULL → CASCADE
--    When an adult guest row is deleted, any minor rows that reference
--    it as parent should also be removed. SET NULL left orphan minor
--    rows with parent_guest_id = NULL, breaking the Alloggiati export
--    (parent-child column is blank) and leaving stale rows in the table.
--
-- 2. Unique index on (booking_id, lower(full_name), birth_date)
--    Prevents duplicate manifest rows on booking widget double-submit.
--    A guest tapping "Continue" on a slow connection can fire two
--    concurrent createBookingGuests requests, each inserting the same
--    name+dob pair. The second concurrent insert now fails with a
--    unique-violation, which the app surfaces as a soft error rather
--    than inserting a duplicate and sending a second upload-link email.
--    lower(full_name) normalises "Mario Rossi" vs "mario rossi".

-- Fix #1: Promote ON DELETE SET NULL → CASCADE on parent_guest_id
-- Safe to run on a live table — the FK drop+add is a metadata-only
-- operation in Postgres and does not rewrite rows.
ALTER TABLE booking_guests
  DROP CONSTRAINT IF EXISTS booking_guests_parent_guest_id_fkey;

ALTER TABLE booking_guests
  ADD CONSTRAINT booking_guests_parent_guest_id_fkey
    FOREIGN KEY (parent_guest_id)
    REFERENCES booking_guests(id)
    ON DELETE CASCADE;

-- Fix #4: Prevent double-submit duplicates
-- Partial UNIQUE across the three fields that uniquely identify a
-- human in the manifest for one stay. Not a PRIMARY KEY because the
-- host can theoretically have two guests with the same full name and
-- birthday (rare but legally possible — Polizia accepts both rows).
-- If this edge-case ever surfaces, the host can add the second guest
-- manually via the dashboard resend flow.
CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_guests_unique_per_booking
  ON booking_guests (booking_id, lower(full_name), birth_date);
