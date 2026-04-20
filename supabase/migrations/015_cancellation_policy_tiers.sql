-- Tiered cancellation policies + snapshot at booking time
-- See Notion: Bedly — Cancellation Policies — Product Spec

-- 1. Add snapshot column to bookings (immutable copy of policy at booking time)
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS cancellation_policy_snapshot JSONB;

COMMENT ON COLUMN bookings.cancellation_policy_snapshot IS
  'Immutable snapshot of property cancellation policy at booking creation. Schema: { type, preset, tiers: [{days_before_checkin, refund_percent}], custom_text }';

-- 2. Backfill existing bookings with current property policy (legacy compat)
UPDATE bookings b
SET cancellation_policy_snapshot = jsonb_build_object(
  'type',
    CASE COALESCE(p.settings->>'cancellation_policy', 'flexible-48h')
      WHEN 'non-refundable' THEN 'non-refundable'
      ELSE 'flexible'
    END,
  'preset', COALESCE(p.settings->>'cancellation_policy', 'flexible-48h'),
  'tiers',
    CASE COALESCE(p.settings->>'cancellation_policy', 'flexible-48h')
      WHEN 'flexible-7d' THEN '[{"days_before_checkin":7,"refund_percent":100},{"days_before_checkin":0,"refund_percent":0}]'::jsonb
      WHEN 'non-refundable' THEN '[{"days_before_checkin":0,"refund_percent":0}]'::jsonb
      ELSE '[{"days_before_checkin":2,"refund_percent":100},{"days_before_checkin":0,"refund_percent":0}]'::jsonb
    END,
  'custom_text', NULL
)
FROM rooms r
JOIN properties p ON p.id = r.property_id
WHERE r.id = b.room_id
  AND b.cancellation_policy_snapshot IS NULL;
