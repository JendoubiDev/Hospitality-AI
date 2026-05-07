-- 061_storage_buckets.sql
-- Codifies the storage buckets the app expects so a fresh Supabase project
-- (staging clone, future test env, disaster-recovery rebuild) gets the same
-- shape automatically. Without this the buckets are created via Studio UI
-- and silently drift between environments — exactly what hit room-photos
-- in production on 2026-05-07 (every photo upload during setup failed
-- because the bucket didn't exist).
--
-- `documents` was already manually created in production before this
-- migration; the ON CONFLICT clause keeps it idempotent for that env.

-- Public room/property photos. Anyone can SELECT (booking widget renders
-- them anonymously); only service_role writes (the /api/upload route is
-- service-role-backed).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'room-photos',
  'room-photos',
  true,
  5242880, -- 5 MB, aligned to MAX_FILE_SIZE in src/app/api/upload/route.ts
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "room_photos_public_read" ON storage.objects;
CREATE POLICY "room_photos_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'room-photos');

DROP POLICY IF EXISTS "room_photos_service_role_write" ON storage.objects;
CREATE POLICY "room_photos_service_role_write" ON storage.objects
  FOR INSERT TO service_role
  WITH CHECK (bucket_id = 'room-photos');

DROP POLICY IF EXISTS "room_photos_service_role_update" ON storage.objects;
CREATE POLICY "room_photos_service_role_update" ON storage.objects
  FOR UPDATE TO service_role
  USING (bucket_id = 'room-photos');

DROP POLICY IF EXISTS "room_photos_service_role_delete" ON storage.objects;
CREATE POLICY "room_photos_service_role_delete" ON storage.objects
  FOR DELETE TO service_role
  USING (bucket_id = 'room-photos');

-- Private documents (rental agreements, ID uploads). Service-role-only;
-- access from the app is brokered through signed URLs in /api/documents/.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents',
  'documents',
  false,
  10485760, -- 10 MB; rental agreements + ID PDFs fit comfortably
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "documents_service_role_all" ON storage.objects;
CREATE POLICY "documents_service_role_all" ON storage.objects
  FOR ALL TO service_role
  USING (bucket_id = 'documents')
  WITH CHECK (bucket_id = 'documents');
