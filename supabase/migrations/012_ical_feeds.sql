-- iCal feeds for OTA channel sync
CREATE TABLE IF NOT EXISTS ical_feeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('import', 'export')),
  channel text NOT NULL DEFAULT 'other', -- booking.com, airbnb, vrbo, other
  url text, -- external iCal URL for imports, null for exports
  export_token text UNIQUE, -- unique token for export URL (prevents guessing)
  enabled boolean NOT NULL DEFAULT true,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- OTA calendar blocks (imported from external iCal feeds)
CREATE TABLE IF NOT EXISTS ical_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_id uuid NOT NULL REFERENCES ical_feeds(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  external_uid text NOT NULL, -- VEVENT UID from iCal
  summary text, -- event summary/title
  check_in date NOT NULL,
  check_out date NOT NULL,
  channel text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (feed_id, external_uid)
);

-- Indexes
CREATE INDEX idx_ical_feeds_room ON ical_feeds(room_id);
CREATE INDEX idx_ical_feeds_property ON ical_feeds(property_id);
CREATE INDEX idx_ical_feeds_export_token ON ical_feeds(export_token);
CREATE INDEX idx_ical_blocks_room_dates ON ical_blocks(room_id, check_in, check_out);

-- RLS
ALTER TABLE ical_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE ical_blocks ENABLE ROW LEVEL SECURITY;
