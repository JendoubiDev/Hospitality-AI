-- 065_booking_guests.sql
--
-- Per-booking guest manifest for TULPS Art. 109 compliance (Italian
-- State Police "Alloggiati Web" portal). The current bookings flow
-- only captures the booker's identity — Italian law requires every
-- overnight guest (including minors) to be registered within 24h of
-- arrival. Without per-guest data Bedly can't generate the Alloggiati
-- Web export file, and hosts have to capture every other guest at
-- check-in by hand.
--
-- Why a new table instead of extending `guests` (CRM):
--   - `guests` is the host's CRM — one row per email, reused across
--     bookings, carries `last_stay`, `visits_count`, etc.
--   - `booking_guests` is the per-stay manifest — N rows per booking,
--     scoped to that single stay, holds upload tokens and AI
--     verification status.
--   - When an adult uploads their document we'll upsert the matching
--     `guests` row so the CRM still reflects the full attendance
--     (handled in /api/guest-doc/[token] route, not via FK).
--
-- Design notes:
--   - is_minor stored as plain boolean (computed at insert by app code,
--     because Postgres GENERATED ALWAYS uses immutable functions only
--     and `age()` calls now()).
--   - doc_upload_token is null for minors (parent handles their data;
--     no document required by Alloggiati Web for under-18s).
--   - reminder_*_sent_at timestamps gate the cron — we never send the
--     same reminder twice for the same guest.

CREATE TABLE IF NOT EXISTS booking_guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,

  -- Anagraphic data required by Alloggiati Web for every guest.
  full_name text NOT NULL,
  birth_date date NOT NULL,
  birth_place text,
  -- ISO 3166-1 alpha-2 country code (IT, US, DE, ...). The Alloggiati
  -- Web file format wants the 3-char code, but storing alpha-2 is the
  -- web standard; we map alpha-2 → alpha-3 at export time.
  nationality text NOT NULL,

  -- Minor handling
  is_minor boolean NOT NULL,
  parent_guest_id uuid REFERENCES booking_guests(id) ON DELETE SET NULL,

  -- Adult-only fields. Email is null for minors (parent owns the link).
  email text,

  -- Document upload + verification
  document_id uuid REFERENCES guest_documents(id) ON DELETE SET NULL,
  doc_upload_token text UNIQUE,
  doc_upload_token_expires_at timestamptz,
  ai_verification_status text NOT NULL DEFAULT 'pending',

  -- GDPR consent — captured at upload time, not at booking
  -- (the booker can't consent on behalf of accompanying adults).
  consent_given_at timestamptz,

  -- Reminder cadence — set when the cron actually emits the message,
  -- so a one-off retry doesn't double-send.
  reminder_t3_sent_at timestamptz,
  reminder_t1_sent_at timestamptz,
  reminder_d0_sent_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Constraints --------------------------------------------------------

-- Minors don't get email/upload tokens — parent's manifest entry covers
-- the legal requirement.
ALTER TABLE booking_guests
  ADD CONSTRAINT booking_guests_minor_no_email
  CHECK (NOT (is_minor AND email IS NOT NULL));

ALTER TABLE booking_guests
  ADD CONSTRAINT booking_guests_minor_no_token
  CHECK (NOT (is_minor AND doc_upload_token IS NOT NULL));

-- Email format sanity check (full RFC validation lives at the API)
ALTER TABLE booking_guests
  ADD CONSTRAINT booking_guests_email_format
  CHECK (email IS NULL OR email ~* '^[^@]+@[^@]+\.[^@]+$');

-- Nationality must be 2-letter ISO 3166-1 alpha-2 (uppercase)
ALTER TABLE booking_guests
  ADD CONSTRAINT booking_guests_nationality_iso
  CHECK (nationality ~ '^[A-Z]{2}$');

-- AI verification status enumeration kept inline so a typo in the
-- app code throws on insert instead of silently accepting garbage.
ALTER TABLE booking_guests
  ADD CONSTRAINT booking_guests_ai_status_values
  CHECK (ai_verification_status IN (
    'pending',          -- token issued, awaiting upload
    'verified',         -- AI passed (OCR + match)
    'rejected',         -- AI failed (e.g. expired doc, mismatch)
    'manual_review',    -- AI low-confidence, needs host action
    'manual_uploaded'   -- host captured at check-in, no AI step
  ));

-- Birth date sanity — refuse obviously-bad data (DOB in future, or
-- absurdly far in the past).
ALTER TABLE booking_guests
  ADD CONSTRAINT booking_guests_birth_date_sane
  CHECK (birth_date >= '1900-01-01' AND birth_date <= CURRENT_DATE);

-- Indexes ------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_booking_guests_booking ON booking_guests(booking_id);

-- Partial index — only adults with active tokens. Minors have no token.
CREATE INDEX IF NOT EXISTS idx_booking_guests_token
  ON booking_guests(doc_upload_token)
  WHERE doc_upload_token IS NOT NULL;

-- Cron lookup: "find guests who need a T-3 reminder today"
CREATE INDEX IF NOT EXISTS idx_booking_guests_reminder_pending
  ON booking_guests(booking_id)
  WHERE reminder_t3_sent_at IS NULL AND ai_verification_status = 'pending';

-- updated_at trigger -------------------------------------------------

CREATE OR REPLACE FUNCTION public.tg_booking_guests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS booking_guests_set_updated_at ON booking_guests;
CREATE TRIGGER booking_guests_set_updated_at
  BEFORE UPDATE ON booking_guests
  FOR EACH ROW EXECUTE FUNCTION public.tg_booking_guests_updated_at();

-- RLS ----------------------------------------------------------------

ALTER TABLE booking_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_guests FORCE ROW LEVEL SECURITY;

-- Hosts see + update guests of bookings on properties they own or
-- collaborate on (via team_members.active=true). Service-role calls
-- (e.g. /api/guest-doc/[token]) bypass RLS — token validation happens
-- in the API layer, not here.
CREATE POLICY "booking_guests_host_read" ON booking_guests
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM bookings b
      JOIN rooms r ON r.id = b.room_id
      JOIN properties p ON p.id = r.property_id
      WHERE b.id = booking_guests.booking_id
        AND (
          p.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM team_members tm
            WHERE tm.property_id = p.id
              AND tm.auth_user_id = auth.uid()
              AND tm.active = true
          )
        )
    )
  );

CREATE POLICY "booking_guests_host_update" ON booking_guests
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM bookings b
      JOIN rooms r ON r.id = b.room_id
      JOIN properties p ON p.id = r.property_id
      WHERE b.id = booking_guests.booking_id
        AND (
          p.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM team_members tm
            WHERE tm.property_id = p.id
              AND tm.auth_user_id = auth.uid()
              AND tm.active = true
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM bookings b
      JOIN rooms r ON r.id = b.room_id
      JOIN properties p ON p.id = r.property_id
      WHERE b.id = booking_guests.booking_id
        AND (
          p.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM team_members tm
            WHERE tm.property_id = p.id
              AND tm.auth_user_id = auth.uid()
              AND tm.active = true
          )
        )
    )
  );

COMMENT ON TABLE booking_guests IS
  'Per-booking guest manifest for TULPS Art. 109 compliance. One row per overnight guest (booker, adults, minors). Adults get a signed upload token + email link; minors are anagraphic-only.';
