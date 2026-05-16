-- extracted_fields: AI extraction audit log (epic #236, issue #239).
--
-- Stores the raw fields Claude Vision pulled from the uploaded document,
-- BEFORE the guest validated/edited them. NULL for guests who used the
-- manual-entry fallback (no document uploaded).
--
-- Compare extracted_fields with the actual first_name/last_name/doc_number
-- etc. columns to audit what the user changed after AI extraction.
-- Useful for training data, hallucination debugging, and compliance proof
-- that a human reviewed the AI output before submission.

ALTER TABLE booking_guests
  ADD COLUMN IF NOT EXISTS extracted_fields JSONB;

COMMENT ON COLUMN booking_guests.extracted_fields IS
  'Raw fields extracted by AI from uploaded document before user validation. NULL for manual-entry fallback. Compare with actual columns to audit what the user changed.';
