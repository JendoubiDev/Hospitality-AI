-- Migration 107: backfill properties.plan column from settings.plan
--
-- Incident fix. #331 (M-14) changed plan resolution to read the `plan` COLUMN
-- first (getPlanForProperty/requireFeature/requireLimitForProperty):
--     data.plan ?? settings.plan ?? 'free'
-- But the column is `NOT NULL DEFAULT 'free'` (migration 013), so it is never
-- NULL — the `?? settings.plan` fallback is dead code. Any property whose paid
-- tier lived only in settings.plan (legacy rows: subscribed/gifted before the
-- column was also written) silently resolved to 'free' → 10 bookings/month cap
-- + feature gates. 17 production properties were affected.
--
-- settings.plan was the historical source of truth (the app read it exclusively
-- before M-14), so copy it into the column to make the column authoritative as
-- M-14 intended. Stripe webhook + gift redemption already write the column on
-- every change, so this only repairs legacy rows. Idempotent.
UPDATE properties
SET plan = settings->>'plan'
WHERE plan = 'free'
  AND (settings->>'plan') IN ('pro', 'business', 'enterprise');
