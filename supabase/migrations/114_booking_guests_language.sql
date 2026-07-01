-- #387 — per-companion language for truly localized companion emails.
-- Additive, nullable. NULL means "unknown" → callers fall back to the booker's
-- guests.language, then "en". Populated by the guest-doc mini-wizard confirm
-- (POST /api/guest-doc/[token]) with the companion's chosen UI locale.
alter table booking_guests
  add column if not exists language text;
