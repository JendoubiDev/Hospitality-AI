-- supabase/migrations/091_booking_guests_companion_state.sql
-- Multi-guest check-in redesign (spec
-- docs/superpowers/specs/2026-06-02-multi-guest-checkin-design.md).
-- Four columns drive the new state machine + audit trail.

alter table public.booking_guests
  add column if not exists link_opened_at timestamptz,
  add column if not exists submitted_by text,
  add column if not exists booker_notified_at timestamptz,
  add column if not exists manual_consent_at timestamptz;

alter table public.booking_guests
  add constraint booking_guests_submitted_by_check
  check (submitted_by in ('self', 'booker', 'booker_minor'));

comment on column public.booking_guests.link_opened_at is
  'First time the companion accessed /guest-doc/[token]. Idempotent — set once. '
  'Drives the "opened but not finished" badge in the booker dashboard.';
comment on column public.booking_guests.submitted_by is
  'Path of data entry: ''self'' (companion via mini-wizard), ''booker'' (booker '
  'via Compila io for an adult), ''booker_minor'' (booker for a minor). Source '
  'of truth for the manager review confidence display.';
comment on column public.booking_guests.booker_notified_at is
  'Last time we emailed the booker about this row being incomplete. At most '
  'one email per booking_guests row per booking lifetime.';
comment on column public.booking_guests.manual_consent_at is
  'Set when the booker confirms the Compila io disclaimer for an adult. Paired '
  'with an audit_logs entry (event=''guest.compiled_by_booker'').';
