-- Stripe webhook event logs for debugging and idempotency
CREATE TABLE IF NOT EXISTS stripe_webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_event_id text UNIQUE NOT NULL,
  event_type text NOT NULL,
  status text NOT NULL DEFAULT 'processing', -- processing, success, error
  payload jsonb,
  error_message text,
  processing_time_ms integer,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index for fast lookups by event ID (idempotency check)
CREATE INDEX idx_webhook_logs_stripe_event_id ON stripe_webhook_logs(stripe_event_id);

-- Index for querying by type and status (debugging)
CREATE INDEX idx_webhook_logs_event_type ON stripe_webhook_logs(event_type, status);

-- Auto-cleanup: logs older than 90 days (optional cron)
CREATE INDEX idx_webhook_logs_created_at ON stripe_webhook_logs(created_at);

-- RLS: only service role can read/write
ALTER TABLE stripe_webhook_logs ENABLE ROW LEVEL SECURITY;
