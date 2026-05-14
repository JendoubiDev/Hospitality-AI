-- Issue #215: per-room access code override.
-- Hosts with multiple rooms and per-room keypads (e.g. 7-room boutique hotel)
-- can now configure a distinct code per room.  The cron and manual-send logic
-- reads room.access_info first and falls back to property.access_info so
-- single-code properties keep working unchanged.
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS access_info JSONB;
