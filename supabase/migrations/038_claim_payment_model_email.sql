-- Migration 038: claim_payment_model_email RPC
--
-- Atomic "send-once" guard for the host onboarding email triggered by the
-- Stripe Connect webhook when a property's connected account first becomes
-- chargeable. Stripe replays account.updated events liberally; without an
-- atomic claim the email could fire multiple times.
--
-- The RPC sets settings.payment_model_email_sent = true ONLY if it isn't
-- already set AND the account is currently chargeable. It returns the row's
-- owner identifier (preferring the column, falling back to the legacy
-- settings.owner_user_id JSONB key) and the property name, so the webhook
-- handler can resolve the owner's email and send the message.
--
-- Subsequent calls for the same stripe_account_id return zero rows (because
-- the WHERE clause excludes already-flagged rows), so the email is sent at
-- most once per property.

CREATE OR REPLACE FUNCTION claim_payment_model_email(p_stripe_account_id text)
RETURNS TABLE(owner_user_id text, property_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE properties
  SET settings = jsonb_set(
    coalesce(settings, '{}'::jsonb),
    '{payment_model_email_sent}',
    'true'::jsonb,
    true
  )
  WHERE properties.stripe_account_id = p_stripe_account_id
    AND coalesce((properties.settings->>'payment_model_email_sent')::boolean, false) = false
    AND properties.stripe_charges_enabled = true
  RETURNING
    coalesce(
      properties.owner_user_id::text,
      properties.settings->>'owner_user_id'
    ),
    properties.name;
END;
$$;

-- Service role (used by the webhook handler) must be able to call this.
GRANT EXECUTE ON FUNCTION claim_payment_model_email(text) TO service_role;
REVOKE EXECUTE ON FUNCTION claim_payment_model_email(text) FROM PUBLIC, anon, authenticated;
