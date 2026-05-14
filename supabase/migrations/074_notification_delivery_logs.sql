-- Migration 074: notification_delivery_logs
-- Audit log for every guest-facing notification sent by the system.
-- Used by src/lib/notifications/delivery-logger.ts.

CREATE TABLE IF NOT EXISTS notification_delivery_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id  uuid REFERENCES properties(id) ON DELETE SET NULL,
  user_id      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  channel      text NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp', 'push', 'in_app')),
  category     text NOT NULL,   -- template key, e.g. 'access_info_release'
  recipient    text,            -- email or phone, truncated/redacted at write time
  status       text NOT NULL CHECK (status IN ('queued', 'sent', 'failed', 'retrying', 'skipped')),
  provider     text,            -- 'resend' | 'twilio' | etc.
  error_message text,
  attempt      integer NOT NULL DEFAULT 1,
  latency_ms   integer,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- RLS: no direct anon/authenticated access — written via service_role only
ALTER TABLE notification_delivery_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ndl_deny_all" ON notification_delivery_logs FOR ALL TO anon, authenticated USING (false);

-- Indexes for monitoring/debugging
CREATE INDEX IF NOT EXISTS idx_ndl_property_created
  ON notification_delivery_logs (property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ndl_status_category
  ON notification_delivery_logs (status, category);
