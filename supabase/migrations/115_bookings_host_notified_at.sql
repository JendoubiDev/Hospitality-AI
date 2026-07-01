-- Host booking-email dedup. notifyHostNewBooking fires from BOTH submitBooking
-- (creation) and the Stripe webhook (payment) — a conditional update on this
-- column guarantees the host gets exactly ONE "new booking" email per booking.
alter table bookings
  add column if not exists host_notified_at timestamptz;
