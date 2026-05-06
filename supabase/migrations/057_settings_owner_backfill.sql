-- Backfill the legacy JSON key for code paths that still read manager
-- ownership from `settings` while the app migrates fully to
-- `properties.owner_user_id`. The function fix itself already shipped in
-- 055_get_my_property_ids_fixup.sql, so this migration only rewrites the
-- existing JSONB rows.

UPDATE public.properties
SET settings = COALESCE(settings, '{}'::jsonb)
  || jsonb_build_object('owner_user_id', owner_user_id::text)
WHERE owner_user_id IS NOT NULL
  AND COALESCE(settings->>'owner_user_id', '') <> owner_user_id::text;
