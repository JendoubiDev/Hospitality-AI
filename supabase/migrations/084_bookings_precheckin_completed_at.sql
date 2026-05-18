-- Migration 084: bookings.precheckin_completed_at
-- Tracks the moment the guest finished the v2 check-in wizard
-- (Step 4 consent submitted). Used by the manifest PATCH endpoint
-- as an idempotency gate so the host gets exactly one push when
-- pre-check-in is finalized — not one per autosave keystroke.
--
-- Distinct from `compliance_submissions` (which records a *successful*
-- authority submission like Alloggiati/ROS): a manifest can be complete
-- and ready for the host to inspect before any compliance call fires.

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS precheckin_completed_at TIMESTAMPTZ;

COMMENT ON COLUMN bookings.precheckin_completed_at IS
  'When the guest finalized the pre-check-in wizard (Step 4 consent). NULL until the wizard submits with final=true.';
