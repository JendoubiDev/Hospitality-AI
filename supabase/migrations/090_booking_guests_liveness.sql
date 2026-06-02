-- supabase/migrations/090_booking_guests_liveness.sql
-- Persist Didit liveness score + verdict alongside face match. PR #301 wires
-- both through manifest PATCH but currently only the face score is stored;
-- the BiometricPanel (commit c076af9) can therefore show "Face match · 85%"
-- but only "pass / fail / review" for liveness. Issue #304.

alter table public.booking_guests
  add column if not exists liveness_score numeric,
  add column if not exists liveness_verdict text;

alter table public.booking_guests
  add constraint booking_guests_liveness_verdict_check
  check (liveness_verdict in ('pass', 'fail', 'review'));

comment on column public.booking_guests.liveness_score is
  'Normalised 0.0–1.0 liveness score from Didit (raw 0–100 ÷ 100). NULL when '
  'extract-doc soft-failed or liveness was skipped (manual entry).';
comment on column public.booking_guests.liveness_verdict is
  'pass | fail | review — Didit verdict. Combined with face_match verdict to '
  'compute face_verified server-side in manifest PATCH (PR #301).';
