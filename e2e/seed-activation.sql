-- =============================================================================
-- STAGING ONLY — DO NOT RUN ON PRODUCTION
-- =============================================================================
-- This seed creates two test properties for manually validating the
-- per-unit pricing activation flows (Task A10) against Stripe TEST-mode
-- data. It is NOT part of the automated test suite and must NEVER be
-- applied to the production Supabase project (ffprvxvsjvaswwmzeizx).
--
-- Target: STAGING ONLY — Supabase project ref agtahelcbqaqhwaqqius
--
-- BEFORE APPLYING:
--   1. Set NEW_BILLING_ENABLED=true on Vercel STAGING (Preview + relevant
--      env) and confirm Stripe TEST keys (STRIPE_SECRET_KEY /
--      STRIPE_PUBLISHABLE_KEY, sk_test_.../pk_test_...) are configured
--      for staging.
--   2. In the Stripe TEST dashboard, manually create:
--        - a test Customer
--        - a flat monthly test Subscription for that customer
--      and copy their ids into the placeholders below.
--   3. Pick (or create) a real staging test-user row in `auth.users` and
--      copy its uuid into the placeholders below.
--   4. Replace EVERY placeholder token (angle brackets) before applying.
--      Do not apply this file while any `<...>` placeholder remains.
--
-- HOW TO APPLY (staging only):
--   Option A — Supabase MCP:
--     mcp: claude.ai Supabase -> apply_migration or execute_sql
--     project ref: agtahelcbqaqhwaqqius
--     (paste the filled-in contents of this file)
--
--   Option B — psql:
--     psql "$STAGING_DATABASE_URL" -f e2e/seed-activation.sql
--     (STAGING_DATABASE_URL must point at agtahelcbqaqhwaqqius; never prod)
--
-- This script is idempotent — it uses fixed UUIDs and
-- INSERT ... ON CONFLICT (id) DO UPDATE, so it is safe to re-run after
-- editing placeholders or resetting local state.
-- =============================================================================
--
-- =============================================================================
-- MANUAL E2E CHECKLIST (run after seeding + env setup, staging only)
-- =============================================================================
-- 1. NEW SIGNUP → PER-UNIT SUBSCRIBE
--    Sign up a brand-new staging account (not the seeded rows), then call
--      POST /api/stripe/subscribe   { "billing": "monthly" }
--    Expected: in the Stripe TEST dashboard, a new subscription is created
--    with 3 line items — 1x base item (quantity 1) + 1x per-unit item whose
--    quantity N matches the account's current room count. Verify the
--    per-unit quantity equals the number of active rooms on the property.
--
-- 2. ADD ROOM → PRORATION INCREMENT
--    As a per_unit host, add a new room in the manager UI.
--    Expected: a confirm-cost dialog appears showing "€current → €next"
--    (current monthly cost vs. cost after the new room). On confirm, the
--    Stripe TEST subscription's per-unit line item quantity increments by
--    1 and a proration invoice item appears on the subscription/upcoming
--    invoice.
--
-- 3. REMOVE / ARCHIVE ROOM → PRORATION DECREMENT
--    Remove or archive an existing room on the same per_unit host.
--    Expected: no confirmation dialog is shown; the per-unit quantity
--    decrements by 1 and a proration credit line item appears.
--
-- 4. LEGACY PROPERTY → SWITCH TO NEW PRICING (uses seeded property (a))
--    Sign in as the seeded legacy test property (id
--    aaaa1111-0000-0000-0000-000000000001), go to Settings → Billing.
--    Expected: a "Switch to the new pricing" panel is shown with the
--    computed €/mo for the property's current room count. Click it to
--    call:
--      POST /api/stripe/migrate-to-per-unit
--    Expected result: the Stripe TEST subscription's single flat item is
--    replaced in place by the new per-unit line items (base + per-unit,
--    same subscription id, no new subscription created); in the
--    database, the property's `billing_model` becomes 'per_unit' and
--    `plan` becomes 'pro'.
--
-- 5. SWISS PROPERTY → CHF CURRENCY (uses seeded property (b))
--    Sign in as the seeded CH test property (id
--    aaaa1111-0000-0000-0000-000000000002) and call:
--      POST /api/stripe/subscribe
--    Expected: the created Stripe TEST subscription's currency is "chf".
-- =============================================================================

-- Placeholders to replace before applying:
--   <STAGING_TEST_USER_ID>          uuid from auth.users on staging
--   <STRIPE_TEST_CUSTOMER_ID>       Stripe TEST customer id, e.g. cus_test_xxx
--   <STRIPE_TEST_SUBSCRIPTION_ID>   Stripe TEST subscription id, e.g. sub_test_xxx

-- -----------------------------------------------------------------------------
-- (a) Legacy paying property — flat monthly test subscription
-- -----------------------------------------------------------------------------
INSERT INTO properties (
  id, owner_user_id, name, address, country, plan, billing_model,
  price_locked_until, settings, archived_at, created_at
) VALUES (
  'aaaa1111-0000-0000-0000-000000000001',
  '<STAGING_TEST_USER_ID>',
  'Activation Test — Legacy',
  'Via di Prova 1, Firenze',
  'IT',
  'business',
  'legacy',
  now() + interval '12 months',
  jsonb_build_object(
    'owner_user_id', '<STAGING_TEST_USER_ID>',
    'stripe_customer_id', '<STRIPE_TEST_CUSTOMER_ID>',
    'stripe_subscription_id', '<STRIPE_TEST_SUBSCRIPTION_ID>',
    'plan', 'business'
  ),
  NULL,
  now()
)
ON CONFLICT (id) DO UPDATE SET
  owner_user_id = EXCLUDED.owner_user_id,
  name = EXCLUDED.name,
  address = EXCLUDED.address,
  country = EXCLUDED.country,
  plan = EXCLUDED.plan,
  billing_model = EXCLUDED.billing_model,
  price_locked_until = EXCLUDED.price_locked_until,
  settings = EXCLUDED.settings,
  archived_at = EXCLUDED.archived_at;

INSERT INTO rooms (id, property_id, name, active)
VALUES
  ('aaaa1111-0000-0000-0000-0000000000a1', 'aaaa1111-0000-0000-0000-000000000001', 'Legacy Room 1', true),
  ('aaaa1111-0000-0000-0000-0000000000a2', 'aaaa1111-0000-0000-0000-000000000001', 'Legacy Room 2', true),
  ('aaaa1111-0000-0000-0000-0000000000a3', 'aaaa1111-0000-0000-0000-000000000001', 'Legacy Room 3', true)
ON CONFLICT (id) DO UPDATE SET
  property_id = EXCLUDED.property_id,
  name = EXCLUDED.name,
  active = EXCLUDED.active;

-- -----------------------------------------------------------------------------
-- (b) Swiss property — CHF currency test
-- -----------------------------------------------------------------------------
INSERT INTO properties (
  id, owner_user_id, name, address, country, plan, billing_model,
  price_locked_until, settings, archived_at, created_at
) VALUES (
  'aaaa1111-0000-0000-0000-000000000002',
  '<STAGING_TEST_USER_ID>',
  'Activation Test — CH',
  'Bahnhofstrasse 1, Zurich',
  'CH',
  'free',
  'legacy',
  NULL,
  jsonb_build_object(
    'owner_user_id', '<STAGING_TEST_USER_ID>'
  ),
  NULL,
  now()
)
ON CONFLICT (id) DO UPDATE SET
  owner_user_id = EXCLUDED.owner_user_id,
  name = EXCLUDED.name,
  address = EXCLUDED.address,
  country = EXCLUDED.country,
  plan = EXCLUDED.plan,
  billing_model = EXCLUDED.billing_model,
  price_locked_until = EXCLUDED.price_locked_until,
  settings = EXCLUDED.settings,
  archived_at = EXCLUDED.archived_at;

INSERT INTO rooms (id, property_id, name, active)
VALUES
  ('aaaa1111-0000-0000-0000-0000000000b1', 'aaaa1111-0000-0000-0000-000000000002', 'CH Room 1', true),
  ('aaaa1111-0000-0000-0000-0000000000b2', 'aaaa1111-0000-0000-0000-000000000002', 'CH Room 2', true)
ON CONFLICT (id) DO UPDATE SET
  property_id = EXCLUDED.property_id,
  name = EXCLUDED.name,
  active = EXCLUDED.active;

-- =============================================================================
-- End of seed-activation.sql — STAGING ONLY, remember to replace placeholders
-- =============================================================================
