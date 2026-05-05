-- Per-message auto-translation cache for the inbox UX.
-- detected_lang: ISO-2 code populated on insert (one Claude call).
-- translations: jsonb keyed by ISO-2 locale (e.g. {"it": "...", "de": "..."}).
-- Lazy-filled on read for any locale that is not the detected one.

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS detected_lang text,
  ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_messages_detected_lang
  ON messages(detected_lang)
  WHERE detected_lang IS NOT NULL;
