-- Migration 109: reject direct bookings that land on an OTA/iCal-blocked date (C-2)
--
-- Audit C-2 (HIGH): the booking write path (submit_booking RPC + manual route)
-- enforces overlap only against the `bookings` table (the bookings_no_overlap
-- EXCLUDE constraint + check_room_availability). It never consults `ical_blocks`,
-- the imported Airbnb/Booking.com blocked dates — so a unit booked on an OTA can
-- still be booked directly on Bedly for the same nights (guest-facing overbooking
-- for a PMS whose headline feature is OTA calendar sync).
--
-- A cross-table EXCLUDE constraint isn't possible, so guard at the data layer with
-- a BEFORE INSERT trigger that covers BOTH write paths uniformly. INSERT-only by
-- design: it must not block status transitions (check-in/out) on an existing
-- booking when an overlapping block is imported afterwards. Raises 23P01
-- (exclusion_violation) — the same code the overlap constraint uses, so
-- submitBooking's existing handler and dbErrorResponse both surface it cleanly.

CREATE OR REPLACE FUNCTION public.reject_booking_on_ical_block()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IN ('pending', 'confirmed', 'checked-in') AND EXISTS (
    SELECT 1 FROM ical_blocks ib
    WHERE ib.room_id = NEW.room_id
      AND ib.check_in < NEW.check_out
      AND ib.check_out > NEW.check_in
  ) THEN
    RAISE EXCEPTION 'Room is blocked by an external calendar (OTA) for these dates'
      USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_reject_ical_block ON public.bookings;
CREATE TRIGGER bookings_reject_ical_block
  BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.reject_booking_on_ical_block();
