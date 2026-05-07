-- 060_host_profiles.sql
-- Host-level public profile keyed by user_id. The `handle` is the URL slug
-- behind bedly.io/h/<handle> — a single canonical link the host shares to
-- guests, regardless of how many properties they own.
--
-- - 0 owned properties → /h/<handle> renders an empty-state page
-- - 1 owned property   → /h/<handle> redirects to /book/<id>
-- - 2+ owned properties → /h/<handle> renders the property selector grid
--
-- The handle regex enforces 4-32 chars, lowercase alphanumeric + hyphen,
-- no leading/trailing hyphen — DNS-safe and visually clean.

CREATE TABLE IF NOT EXISTS host_profiles (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  handle     text UNIQUE NOT NULL CHECK (handle ~ '^[a-z0-9][a-z0-9-]{2,30}[a-z0-9]$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_host_profiles_handle ON host_profiles(lower(handle));

ALTER TABLE host_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE host_profiles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "host_profiles_select_public" ON host_profiles;
CREATE POLICY "host_profiles_select_public" ON host_profiles
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "host_profiles_insert_own" ON host_profiles;
CREATE POLICY "host_profiles_insert_own" ON host_profiles
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "host_profiles_update_own" ON host_profiles;
CREATE POLICY "host_profiles_update_own" ON host_profiles
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ─── Backfill ────────────────────────────────────────────────────────────
-- Generate a handle for every existing owner. Handle derivation:
--   1) earliest property name slugified (e.g. "Casa Galati" → "casa-galati")
--   2) email local-part fallback
--   3) numeric suffix on uniqueness collision
--
-- Only runs on rows that don't already have a host_profiles entry, so the
-- migration is idempotent if re-applied.

DO $$
DECLARE
  rec record;
  base_handle text;
  candidate text;
  suffix int;
BEGIN
  FOR rec IN
    SELECT DISTINCT ON (p.owner_user_id)
      p.owner_user_id AS user_id,
      p.name AS property_name,
      u.email AS email
    FROM properties p
    JOIN auth.users u ON u.id = p.owner_user_id
    LEFT JOIN host_profiles hp ON hp.user_id = p.owner_user_id
    WHERE p.owner_user_id IS NOT NULL
      AND hp.user_id IS NULL
    ORDER BY p.owner_user_id, p.created_at ASC
  LOOP
    -- Derive base handle: prefer property name, fall back to email local part.
    base_handle := CASE
      WHEN rec.property_name IS NOT NULL AND length(trim(rec.property_name)) > 0
        THEN regexp_replace(lower(trim(rec.property_name)), '[^a-z0-9]+', '-', 'g')
      ELSE regexp_replace(lower(split_part(rec.email, '@', 1)), '[^a-z0-9]+', '-', 'g')
    END;
    -- Strip leading/trailing hyphens, cap at 30 chars.
    base_handle := regexp_replace(base_handle, '^-+|-+$', '', 'g');
    base_handle := substring(base_handle, 1, 30);
    -- Pad to satisfy the 4-char minimum if too short.
    IF length(base_handle) < 4 THEN
      base_handle := base_handle || 'host';
      base_handle := substring(base_handle, 1, 30);
    END IF;

    -- Find a free slug. Try base, then base-2, base-3, …
    candidate := base_handle;
    suffix := 1;
    WHILE EXISTS (SELECT 1 FROM host_profiles WHERE handle = candidate) LOOP
      suffix := suffix + 1;
      candidate := substring(base_handle, 1, 30 - length(suffix::text) - 1) || '-' || suffix::text;
      EXIT WHEN suffix > 50;
    END LOOP;

    -- Final regex sanity check before insert (the table's CHECK would catch it,
    -- but this lets us fall through safely if derivation produced something odd).
    IF candidate ~ '^[a-z0-9][a-z0-9-]{2,30}[a-z0-9]$' THEN
      INSERT INTO host_profiles (user_id, handle)
      VALUES (rec.user_id, candidate)
      ON CONFLICT (user_id) DO NOTHING;
    END IF;
  END LOOP;
END$$;

COMMENT ON TABLE host_profiles IS
  'Public per-host profile. handle is the URL slug behind bedly.io/h/<handle>. Read by everyone, written only by the owner.';
