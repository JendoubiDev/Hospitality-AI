-- Migration 088: claim_payment_model_email reads from stripe_connect_accounts
--
-- Follow-up to migration 086 (stripe_connect_accounts table). The original RPC
-- in migration 038 set a `payment_model_email_sent` flag inside
-- properties.settings JSONB and looked up owner_user_id from the property row.
-- After the host-account refactor, the canonical source of truth for the
-- Stripe Connect account state is `stripe_connect_accounts`, not `properties`.
--
-- This migration recreates the RPC to:
--   1. Look up the account by stripe_account_id on stripe_connect_accounts
--   2. Atomically claim the "email sent" flag — but on the account row, not
--      on a property row. We add a `payment_model_email_sent_at` timestamptz
--      column for the claim guard (NULL = not yet sent).
--   3. Return owner_user_id (from the account row) and `label` (the host-
--      visible account name) instead of `property_name`. An account can serve
--      multiple properties, so a single "the property name" no longer makes
--      sense — we use the account's label as the closest analogue.
--
-- Same input contract (p_stripe_account_id text), but the return field
-- `property_name` is renamed to `label`. The webhook handler was updated in
-- the same change to read `claimed.label` instead of `claimed.property_name`.

-- Add the per-account claim flag.
alter table public.stripe_connect_accounts
  add column if not exists payment_model_email_sent_at timestamptz;

-- Recreate the RPC. We DROP first because the return shape (column names)
-- changed — Postgres won't allow CREATE OR REPLACE to alter a function's
-- RETURNS TABLE column list.
drop function if exists public.claim_payment_model_email(text);

create function public.claim_payment_model_email(p_stripe_account_id text)
returns table(owner_user_id text, label text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.stripe_connect_accounts a
     set payment_model_email_sent_at = now()
   where a.stripe_account_id = p_stripe_account_id
     and a.payment_model_email_sent_at is null
     and a.charges_enabled = true
     and a.deleted_at is null
  returning
    a.owner_user_id::text,
    a.label;
end;
$$;

-- Service role (used by the webhook handler) must be able to call this.
grant execute on function public.claim_payment_model_email(text) to service_role;
revoke execute on function public.claim_payment_model_email(text) from public, anon, authenticated;

comment on function public.claim_payment_model_email(text) is
  'Atomic send-once guard for the host first-activation email. Sets '
  'payment_model_email_sent_at on the stripe_connect_accounts row keyed by '
  'stripe_account_id, but only if NULL and charges_enabled=true. Returns the '
  'owner identifier and the account label so the webhook can resolve email + '
  'personalize the message. Subsequent calls for the same account return zero '
  'rows.';
