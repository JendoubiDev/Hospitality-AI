-- 101_guests_email_lower_unique.sql
-- Issue #315: guests.email had a plain case-sensitive UNIQUE (migration 001),
-- so `Mario@Example.com` and `mario@example.com` could become two rows. All
-- application writers are now normalized to lowercase (findOrCreateGuest,
-- manual booking, import, guest-doc extract; the verify/* routes already
-- lowercased), making the previous booking-time "heal" mitigation unnecessary.
--
-- This index enforces case-insensitive uniqueness at the DB level — a final
-- backstop so a future writer that forgets to lowercase still can't split a
-- guest. Production/staging currently have zero mixed-case rows (verified), so
-- the index builds cleanly with no dedup needed. CREATE INDEX (not
-- CONCURRENTLY) so it runs inside the migration transaction; the table is tiny.
--
-- The legacy plain UNIQUE on email is kept: with all writers lowercasing it is
-- always satisfied, and dropping a named constraint adds risk for no benefit.

create unique index if not exists idx_guests_email_lower on guests (lower(email));
