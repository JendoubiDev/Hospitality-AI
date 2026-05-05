-- Security review remediation, 2026-05-03.

-- Harden SECURITY DEFINER helper against search_path shadowing.
ALTER FUNCTION public.get_my_property_ids()
  SET search_path = public, pg_temp;

-- Guests have no property_id, but they are reachable through bookings.
-- Authenticated managers/collaborators may only read or update guests tied to
-- bookings for their accessible properties.
DROP POLICY IF EXISTS "guests_select" ON guests;
CREATE POLICY "guests_select" ON guests FOR SELECT
USING (
  id IN (
    SELECT b.guest_id
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
);

DROP POLICY IF EXISTS "guests_update" ON guests;
CREATE POLICY "guests_update" ON guests FOR UPDATE TO authenticated
USING (
  id IN (
    SELECT b.guest_id
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
)
WITH CHECK (
  id IN (
    SELECT b.guest_id
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    WHERE r.property_id IN (SELECT get_my_property_ids())
  )
);

-- Webhook logs are service-role only. Make the deny-default posture explicit
-- and remove the raw payload footgun before anyone stores full Stripe events.
ALTER TABLE stripe_webhook_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "stripe_webhook_logs_deny_all" ON stripe_webhook_logs;
CREATE POLICY "stripe_webhook_logs_deny_all"
  ON stripe_webhook_logs
  FOR ALL
  TO public
  USING (false)
  WITH CHECK (false);

ALTER TABLE stripe_webhook_logs
  DROP COLUMN IF EXISTS payload;

COMMENT ON TABLE stripe_webhook_logs IS
  'Service-role-only webhook idempotency and status log. Do not store raw third-party event payloads here.';

-- Hot-path indexes from the security/performance review.
CREATE INDEX IF NOT EXISTS idx_messages_property_sent
  ON messages(property_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_room_dates_all
  ON bookings(room_id, check_in, check_out);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'reviews'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at DESC)';
  END IF;
END$$;

CREATE INDEX IF NOT EXISTS idx_payments_status_due
  ON payments(status, due_at)
  WHERE status IN ('scheduled', 'pending');
