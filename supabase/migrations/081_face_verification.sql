-- De visu verification audit fields (epic #248).
--
-- The Italian ministerial circular of 2024-11-18 ruled that "pure self
-- check-in" — where the host never sees the guest's face — is not
-- compliant with TULPS Art. 109. The check-in v2 wizard now includes a
-- selfie step where the guest holds their document next to their face;
-- Claude Vision compares the selfie face with the face printed on the
-- document and returns a similarity score. The score + the resulting
-- pass/fail decision is persisted here for the host to audit and for the
-- release-access cron to gate on.
--
-- Columns
-- -------
-- booking_guests.face_verified
--   NULL  — selfie not provided yet (or guest used legacy manual flow)
--   true  — AI face match passed OR host manually approved
--   false — AI face match failed and host has not approved (blocks
--           release-access cron from issuing the smart-lock code)
--
-- booking_guests.face_match_score
--   0.0–1.0 confidence from the AI face comparison. NULL when no selfie.
--
-- booking_guests.face_verified_by
--   'ai'   — auto-approved by the face-match AI above the threshold
--   'host' — manually approved by the host from the dashboard
--   NULL   — not yet verified
--
-- booking_guests.face_verified_at
--   When the verification decision was made (AI or host).
--
-- guest_documents.selfie_photo
--   Storage path of the selfie (same bucket as front/back doc photos).

ALTER TABLE booking_guests
  ADD COLUMN IF NOT EXISTS face_verified     BOOLEAN,
  ADD COLUMN IF NOT EXISTS face_match_score  NUMERIC(3,2),
  ADD COLUMN IF NOT EXISTS face_verified_by  TEXT CHECK (face_verified_by IN ('ai','host')),
  ADD COLUMN IF NOT EXISTS face_verified_at  TIMESTAMPTZ;

ALTER TABLE guest_documents
  ADD COLUMN IF NOT EXISTS selfie_photo TEXT;

COMMENT ON COLUMN booking_guests.face_verified IS
  'Outcome of the de visu identity verification. NULL=not done, true=passed (AI or host), false=failed and awaiting host review. Required by IT ministerial circular 2024-11-18.';

COMMENT ON COLUMN booking_guests.face_match_score IS
  'AI face comparison confidence 0.0–1.0. NULL when no selfie provided.';
