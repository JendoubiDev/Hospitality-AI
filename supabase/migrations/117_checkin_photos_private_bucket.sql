-- 117_checkin_photos_private_bucket.sql
--
-- B·N-1 / B-8 (Round 2 architectural review): check-in-instruction photos
-- were written to the PUBLIC `room-photos` bucket via getPublicUrl — anyone
-- who guesses/enumerates the storage path could view a property's door/
-- keybox photos with no auth. Give them their own PRIVATE bucket (same
-- posture as `documents`, migration 061); the app now brokers access via a
-- long-lived signed URL generated at upload time (see
-- src/app/api/manager/checkin-photo/route.ts), so nothing downstream that
-- already stores/renders that URL string needs to change.
--
-- B·N-2: also fixes the HEIC/HEIF gap that made the sibling `room-photos`
-- bucket 500 on iPhone check-in photos (the route accepted image/heic|heif
-- at the app layer, but the bucket allowlist didn't) — this bucket's
-- allowlist includes them from the start.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'checkin-photos',
  'checkin-photos',
  false,
  5242880, -- 5 MB, aligned to MAX_FILE_SIZE in the checkin-photo route
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "checkin_photos_service_role_all" ON storage.objects;
CREATE POLICY "checkin_photos_service_role_all" ON storage.objects
  FOR ALL TO service_role
  USING (bucket_id = 'checkin-photos')
  WITH CHECK (bucket_id = 'checkin-photos');
