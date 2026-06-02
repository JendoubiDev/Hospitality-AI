-- supabase/migrations/087_stripe_connect_accounts_onboarding_check.sql
-- Restore the onboarding_status CHECK constraint that migration 032 had on
-- the legacy properties.stripe_onboarding_status column. Code review on PR
-- for 086 flagged the regression. Allowed states match migration 032 verbatim.

alter table public.stripe_connect_accounts
  add constraint stripe_connect_accounts_onboarding_status_check
  check (onboarding_status in (
    'not_started',
    'pending',
    'requires_action',
    'completed',
    'restricted'
  ));
