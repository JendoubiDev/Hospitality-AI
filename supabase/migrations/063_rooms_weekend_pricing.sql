-- Weekend per-room pricing (Phase A for #176).
-- Existing rooms remain unchanged because weekend_price defaults to NULL,
-- which means "use rooms.price for every night".

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS weekend_price NUMERIC,
  ADD COLUMN IF NOT EXISTS weekend_days INTEGER[] NOT NULL DEFAULT '{5,6}'::INTEGER[];

ALTER TABLE rooms
  ADD CONSTRAINT rooms_weekend_price_check
    CHECK (weekend_price IS NULL OR weekend_price >= 0);

ALTER TABLE rooms
  ADD CONSTRAINT rooms_weekend_days_check
    CHECK (
      array_length(weekend_days, 1) BETWEEN 0 AND 7
      AND weekend_days <@ ARRAY[0,1,2,3,4,5,6]
    );

COMMENT ON COLUMN rooms.weekend_price IS
  'Per-night rate applied when the night''s day-of-week is in weekend_days. NULL = use rooms.price for every night.';

COMMENT ON COLUMN rooms.weekend_days IS
  'Postgres extract(dow): 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat. Default {5,6} = Fri+Sat.';
