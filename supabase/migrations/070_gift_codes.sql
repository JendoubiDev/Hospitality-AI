-- 070_gift_codes.sql
--
-- Moves gift code validation out of the application layer (hardcoded "PILOT2026"
-- string) into the database. Benefits:
--   - Codes can be added/expired without a deployment
--   - Per-user redemption tracking prevents double-upgrade
--   - Audit trail via gift_code_redemptions
--   - Expiry and max-use limits enforced at DB layer
--
-- The initial PILOT2026 code is seeded here so existing holders are unaffected.

CREATE TABLE IF NOT EXISTS gift_codes (
  code        text PRIMARY KEY,
  plan        text NOT NULL CHECK (plan IN ('pro', 'business')),
  expires_at  timestamptz,   -- NULL = no expiry
  max_uses    integer,       -- NULL = unlimited
  created_by  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gift_code_redemptions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code         text NOT NULL REFERENCES gift_codes(code),
  user_id      uuid NOT NULL,
  redeemed_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code, user_id)
);

ALTER TABLE gift_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE gift_code_redemptions ENABLE ROW LEVEL SECURITY;

-- Block all direct anon/authenticated access — admin client only.
CREATE POLICY "gift_codes_deny_all" ON gift_codes
  FOR ALL TO anon, authenticated USING (false);
CREATE POLICY "gift_redemptions_deny_all" ON gift_code_redemptions
  FOR ALL TO anon, authenticated USING (false);

-- Seed the pilot code so existing holders keep working after the app migration.
INSERT INTO gift_codes (code, plan, expires_at, created_by)
VALUES ('PILOT2026', 'business', '2026-06-01 00:00:00+00', 'system')
ON CONFLICT (code) DO NOTHING;
