-- #121: persist AI verification result so managers can review it
ALTER TABLE guest_documents
  ADD COLUMN IF NOT EXISTS ai_result jsonb;

COMMENT ON COLUMN guest_documents.ai_result IS
  'Full output of verify-document AI: confidence, nameMatch, documentNotExpired, imageQuality, issues[], extractedName/Nationality/Number, autoVerified.';
