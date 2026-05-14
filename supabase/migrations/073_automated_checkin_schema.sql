-- Migration 073: Automated Check-in foundation
-- Adds check-in type/config to properties, state machine to bookings,
-- and compliance-required identity fields to booking_guests.

-- ─── PROPERTIES: check-in type + manifest gate + access info ───────────────

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS checkin_type TEXT NOT NULL
    CHECK (checkin_type IN ('self', 'concierge'))
    DEFAULT 'self',
  ADD COLUMN IF NOT EXISTS manifest_strict BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS access_info JSONB DEFAULT NULL;
-- access_info shape: { "code": string, "instructions": string }

COMMENT ON COLUMN properties.checkin_type IS
  'self = lockbox/keypad (auto-send access info); concierge = front-desk handover';
COMMENT ON COLUMN properties.manifest_strict IS
  'When true and checkin_type=self, access info is withheld until manifest is verified';
COMMENT ON COLUMN properties.access_info IS
  'Default access info for the property: { code, instructions }';

-- ─── BOOKINGS: check-in state machine + access delivery timestamp ───────────

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS checkin_status TEXT NOT NULL
    CHECK (checkin_status IN ('pending', 'ready', 'done', 'no_show', 'cancelled'))
    DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS access_info_sent_at TIMESTAMPTZ;

COMMENT ON COLUMN bookings.checkin_status IS
  'pending → ready (manifest+compliance done OR hybrid T-24h) → done (midnight on check_in_date) | no_show | cancelled';
COMMENT ON COLUMN bookings.access_info_sent_at IS
  'Set when the access-info email is sent; NULL = not yet sent. Used by cron as idempotency gate.';

-- Index for the daily access-info-send cron:
-- find bookings in the T-24h window that are ready but not yet sent.
CREATE INDEX IF NOT EXISTS idx_bookings_access_send_queue
  ON bookings (check_in, checkin_status, access_info_sent_at)
  WHERE checkin_status = 'ready' AND access_info_sent_at IS NULL;

-- Index for the midnight auto-advance cron:
-- find ready bookings whose check-in date has passed.
CREATE INDEX IF NOT EXISTS idx_bookings_checkin_status_date
  ON bookings (checkin_status, check_in)
  WHERE checkin_status = 'ready';

-- ─── BOOKING_GUESTS: compliance fields for Alloggiati / SIBA / CSV ──────────
-- These fields are required by IT/PT police registration systems.
-- first_name/last_name are stored separately from full_name for fixed-width
-- format alignment; full_name remains for backward compat.

ALTER TABLE booking_guests
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT,
  ADD COLUMN IF NOT EXISTS sex CHAR(1) CHECK (sex IN ('M', 'F')),
  ADD COLUMN IF NOT EXISTS birth_place_country TEXT,   -- ISO 3166-1 alpha-2 birth country
  ADD COLUMN IF NOT EXISTS residence_country TEXT,     -- ISO 3166-1 alpha-2 residence country
  ADD COLUMN IF NOT EXISTS doc_type TEXT CHECK (
    doc_type IN ('passport', 'identity_card', 'drivers_license', 'residence_permit')
  ),
  ADD COLUMN IF NOT EXISTS doc_number TEXT,
  ADD COLUMN IF NOT EXISTS doc_issuing_country TEXT;   -- ISO 3166-1 alpha-2

COMMENT ON COLUMN booking_guests.sex IS 'M or F — required by Alloggiati Web (IT) and SIBA (PT)';
COMMENT ON COLUMN booking_guests.doc_number IS 'Document number as it appears on the physical document';
COMMENT ON COLUMN booking_guests.doc_type IS 'Type code matching Alloggiati/SIBA document type enums';

-- Index: find guests for a booking that still need compliance data
-- (used by compliance-export route to detect incomplete manifests)
CREATE INDEX IF NOT EXISTS idx_booking_guests_compliance_incomplete
  ON booking_guests (booking_id, sex, doc_number)
  WHERE sex IS NULL OR doc_number IS NULL;
