-- Host trust & safety — guest verification (Phase 1: quick wins)
-- See Notion: Bedly — Host Trust & Safety — Product Spec

-- 1. Add verification flags on guests
ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS id_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS id_verified_at timestamptz;

COMMENT ON COLUMN guests.email_verified IS 'Guest clicked the magic link in their confirmation email.';
COMMENT ON COLUMN guests.phone_verified IS 'Guest completed SMS OTP via Twilio Verify.';
COMMENT ON COLUMN guests.id_verified IS 'Guest completed ID document AI verification (passport / id / driving license).';

-- 2. Email verification tokens table
CREATE TABLE IF NOT EXISTS email_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES bookings(id) ON DELETE CASCADE NOT NULL,
  guest_id uuid REFERENCES guests(id) ON DELETE CASCADE NOT NULL,
  token text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_verifications_token ON email_verifications(token);
CREATE INDEX IF NOT EXISTS idx_email_verifications_booking ON email_verifications(booking_id);

-- 3. Index for the expire-pending-verifications cron (extend to email)
CREATE INDEX IF NOT EXISTS idx_bookings_pending_created
  ON bookings (created_at)
  WHERE status = 'pending';

-- 4. Lock down the new table with RLS
ALTER TABLE email_verifications ENABLE ROW LEVEL SECURITY;

-- Anon cannot access directly — all verification goes through the API (service_role)
CREATE POLICY "email_verifications_deny_anon" ON email_verifications
  FOR ALL TO anon USING (false);

-- Manager can see verifications for their own bookings (tenant-scoped)
CREATE POLICY "email_verifications_manager" ON email_verifications
  FOR SELECT TO authenticated
  USING (
    booking_id IN (
      SELECT b.id FROM bookings b
      JOIN rooms r ON b.room_id = r.id
      WHERE r.property_id IN (SELECT get_my_property_ids())
    )
  );
