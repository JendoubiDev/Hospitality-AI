-- Persistent demo-access codes for sales walkthroughs.
--
-- The standard /login flow (email → 6-digit OTP via email) doesn't work
-- for sales demos: the demo email (sales-demo-XX@bedly.io) is a real
-- mailbox we don't always control, and even if it were, every login
-- would require us to forward the OTP. Worse, Supabase OTPs are
-- single-use + 60-minute TTL, so a sales prospect can't re-enter the
-- demo a week later with the same credentials.
--
-- This table lets admins pre-mint a stable (email, code) pair tied to
-- a specific auth user. The `/api/auth/demo-login` route validates the
-- pair, then mints a fresh Supabase OTP server-side and consumes it
-- to set session cookies. The user sees a code that never expires;
-- under the hood Supabase still sees a normal single-use OTP per login.
--
-- Security: codes are 6-digit strings (1M space), RLS denies all
-- non-service-role access, and the API route is rate-limited per IP.
-- Codes are scoped to staging-only by host check at the API layer.

CREATE TABLE IF NOT EXISTS demo_access_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  code text NOT NULL,
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  UNIQUE (email, code)
);

CREATE INDEX IF NOT EXISTS idx_demo_access_codes_email
  ON demo_access_codes (lower(email));

ALTER TABLE demo_access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE demo_access_codes FORCE ROW LEVEL SECURITY;

-- No policies = no authenticated-role access. Only service-role bypasses
-- RLS, so /api/auth/demo-login (admin client) can read/update.

COMMENT ON TABLE demo_access_codes IS
  'Pre-minted (email, code) pairs that authenticate a fixed demo user via /api/auth/demo-login. Codes are stable and reusable, unlike Supabase magic-link OTPs.';
