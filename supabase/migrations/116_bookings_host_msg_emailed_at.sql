-- #396 — debounce host message-notification emails. Stamped when a guest→host
-- message email goes out; a new email for the same booking is suppressed for
-- 15 minutes so an active back-and-forth doesn't flood the host inbox.
alter table bookings
  add column if not exists host_msg_emailed_at timestamptz;
