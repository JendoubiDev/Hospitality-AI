-- Alloggiati Web API auto-submission (C-3).
-- Each property can store their Questura-issued wsUser + wsPassword so Bedly
-- can submit guest schedules directly to the Italian State Police portal after
-- manifest completion, without host intervention.
--
-- alloggiati_ws_user / alloggiati_ws_password: credentials from the local
-- Questura (each accommodation registers separately).  Store wsPassword as-is
-- for now; rotate through Settings UI.  Future: move to Supabase Vault.
--
-- alloggiati_submitted_at: timestamp of last successful SendSchedule call.
-- alloggiati_submission_ref: receipt identifier returned by the portal.
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS alloggiati_ws_user       TEXT,
  ADD COLUMN IF NOT EXISTS alloggiati_ws_password   TEXT,
  ADD COLUMN IF NOT EXISTS alloggiati_submitted_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS alloggiati_submission_ref TEXT;
