-- Seasonal pricing v1 (manual). Hosts define named date ranges with an
-- override nightly rate per room. Phase 1 of #257 (manual); phase 2 will
-- layer AI dynamic pricing on top.
--
-- Resolution rule (single source of truth in src/lib/pricing/booking-total.ts):
--   1. Match periods covering the night (recurring matches by month/day).
--      Among matches, the NARROWER range wins (smaller end-start span) —
--      so "Natale 22 dic – 6 gen" overrides "Bassa stagione nov–marzo".
--   2. Inside the winning period, weekend_price applies on weekend_days
--      when set; otherwise nightly_price.
--   3. No matching period → fall back to rooms.weekend_price/rooms.price
--      (legacy behaviour, unchanged).
--
-- The period is atomic: room.weekend_price does NOT compose with a
-- period's nightly_price. If the host wants higher weekend rates inside
-- a season they either set period.weekend_price or create a separate
-- "summer weekend" period.

CREATE TABLE IF NOT EXISTS room_rate_periods (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id         uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  name            text NOT NULL,
  start_date      date NOT NULL,
  end_date        date NOT NULL,
  nightly_price   numeric NOT NULL CHECK (nightly_price >= 0),
  weekend_price   numeric CHECK (weekend_price IS NULL OR weekend_price >= 0),
  recurring_yearly boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT room_rate_periods_range_check CHECK (start_date <= end_date),
  CONSTRAINT room_rate_periods_name_length CHECK (char_length(name) BETWEEN 1 AND 80)
);

CREATE INDEX IF NOT EXISTS idx_room_rate_periods_room
  ON room_rate_periods(room_id);

-- Resolve-by-date query path. We filter by room + (date IN range OR
-- recurring match), so a btree on room_id is enough; the period-list
-- per room is small (handful of seasons) so we don't need a GiST/range
-- index. Re-evaluate if a host ends up with 100+ periods per room.

COMMENT ON COLUMN room_rate_periods.recurring_yearly IS
  'true = match by (month, day) regardless of year. Cross-year ranges supported (e.g. Dec 22 – Jan 6).';

COMMENT ON COLUMN room_rate_periods.weekend_price IS
  'Optional override inside the period for weekend nights. NULL = use nightly_price every night of the period (does not fall through to rooms.weekend_price — periods are atomic).';

-- updated_at maintenance
CREATE OR REPLACE FUNCTION set_room_rate_periods_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_room_rate_periods_updated_at ON room_rate_periods;
CREATE TRIGGER trg_room_rate_periods_updated_at
  BEFORE UPDATE ON room_rate_periods
  FOR EACH ROW EXECUTE FUNCTION set_room_rate_periods_updated_at();

-- ---------- RLS ----------
ALTER TABLE room_rate_periods ENABLE ROW LEVEL SECURITY;

-- Managers (authenticated) full access to periods on rooms they own. We
-- reuse the same ownership chain as rooms: rooms → properties → owner_user_id.
-- Column name verified against migrations 055, 060, 065, 078 — caught by
-- Ali during review of PR #260 (the PR B for this feature), would have
-- silently allowed zero rows otherwise.
CREATE POLICY "rate_periods_manager_all" ON room_rate_periods
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM rooms r
      JOIN properties p ON p.id = r.property_id
      WHERE r.id = room_rate_periods.room_id
        AND p.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM rooms r
      JOIN properties p ON p.id = r.property_id
      WHERE r.id = room_rate_periods.room_id
        AND p.owner_user_id = auth.uid()
    )
  );

-- Anon/public read: the booking widget needs to compute the right price
-- when a guest selects dates. Restricted to non-sensitive columns is not
-- possible at policy level, but every column here is non-PII (room ID,
-- date range, price, name). Same exposure shape as rooms.price.
CREATE POLICY "rate_periods_anon_read" ON room_rate_periods
  FOR SELECT
  TO anon
  USING (true);
