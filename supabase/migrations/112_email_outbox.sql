-- Migration 112: transactional email outbox (audit E-2)
--
-- sendBookingConfirmation was awaited on the booking request path inside a
-- try/catch{} with no retry — a Resend outage silently lost the confirmation
-- (which can carry the verification magic-link), with no record. This outbox
-- records send-intent durably; an immediate best-effort dispatch (after the
-- response) handles the happy path, and a cron retries failures with backoff.
--
-- Internal table: service_role only (the admin client + the dispatch cron).
-- RLS enabled with no policies → anon/authenticated denied by default.

create table if not exists public.email_outbox (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null,                 -- e.g. 'booking_confirmation'
  booking_id      uuid references public.bookings(id) on delete set null,
  payload         jsonb not null,                -- the sender's params (re-sendable)
  status          text not null default 'pending', -- pending | sending | sent | failed
  attempts        int  not null default 0,
  last_error      text,
  next_attempt_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  sent_at         timestamptz,
  -- dedup: at most one outbox row per (kind, booking) — guards a re-run of the
  -- enqueue from double-sending.
  constraint email_outbox_kind_booking_uniq unique (kind, booking_id)
);

-- Dispatch query: due rows not yet sent.
create index if not exists idx_email_outbox_due
  on public.email_outbox (next_attempt_at)
  where status in ('pending', 'failed', 'sending');

alter table public.email_outbox enable row level security;
-- No policies: only service_role (admin client + cron) may touch it.
