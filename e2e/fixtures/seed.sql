-- E2E fixtures. Idempotent: fixed UUIDs + ON CONFLICT DO NOTHING.
-- All UUIDs start with e0000000 for easy identification and cleanup.
-- NOTE: the UUIDs are valid RFC-4122 v4 (version nibble 4, variant nibble 8) —
-- this matters because the booking POST validates room_id via Zod 4
-- `z.string().uuid()`, which rejects non-RFC UUIDs (e.g. a 0 version nibble).
-- A plain `e0000000-0000-0000-0000-...` id parses in Postgres but fails the
-- booking schema, so every widget booking 400s. Keep the 4/8 nibbles.
--
-- Schema adaptations vs plan draft:
--   * properties.stripe_charges_enabled is the legacy column; the public API
--     reads stripe_charges_enabled from stripe_connect_accounts.charges_enabled
--     via the FK join. For E2E "Stripe Only" to advertise stripe=true we'd need
--     a connect account row — instead both properties use allow_pay_at_property
--     and/or bank_transfer to satisfy has_any_payment_channel=true. E2E tests
--     that need Stripe checkout must stub the connect account or use platform keys.
--   * properties.owner_user_id is nullable (ON DELETE SET NULL FK) — no auth
--     user required for seed; property is ownerless (admin client bypasses RLS).
--   * rooms.active column exists (not is_active).
--   * guests has no phone_verified_at column — it's phone_verified_at (it exists).
--   * cancellation_policy stored directly as { tiers: [...] } under settings key
--     "cancellation_policy" — readPolicy() accepts that shape.

-- -----------------------------------------------------------------------
-- Property 1: "E2E Hotel" — unpaid payment options ON (regression museum)
-- -----------------------------------------------------------------------
insert into properties (
  id, name, address, description, currency,
  stripe_charges_enabled, settings
)
values (
  'e0000000-0000-4000-8000-0000000000a1',
  'E2E Hotel',
  'Via Test 1, Testville',
  'E2E fixture property — regression museum',
  'EUR',
  true,
  jsonb_build_object(
    -- Pro plan: the regression museum creates many bookings per run, all
    -- counted by created_at within the current calendar month. The Free cap
    -- (10 bookings/month) would reject later bookings once multiple specs run
    -- together. Pro = unlimited bookings + ample room count. No test asserts
    -- on plan, so this is purely a ceiling-lift.
    'plan', 'pro',
    'allow_pay_at_property', true,
    'bank_transfer', jsonb_build_object(
      'enabled',         true,
      'iban',            'IT60X0542811101000000123456',
      'account_holder',  'E2E Host',
      'deadline_days',   3
    ),
    'checkInTime',  '15:00',
    'checkOutTime', '11:00',
    'houseRules',   'No parties. No smoking.',
    'cancellation_policy', jsonb_build_object(
      'tiers', jsonb_build_array(
        jsonb_build_object('days_before_checkin', 2, 'refund_percent', 100),
        jsonb_build_object('days_before_checkin', 0, 'refund_percent', 0)
      )
    )
  )
)
on conflict (id) do nothing;

-- Room: "E2E Single" — max 1 guest (party-size regression fixture)
insert into rooms (id, property_id, name, type, price, max_guests, active)
values (
  'e0000000-0000-4000-8000-0000000000b1',
  'e0000000-0000-4000-8000-0000000000a1',
  'E2E Single', 'single', 80.00, 1, true
)
on conflict (id) do nothing;

-- Room: "E2E Double" — extra-adult surcharge pricing fixture
insert into rooms (id, property_id, name, type, price, max_guests, base_guests, extra_adult_fee, active)
values (
  'e0000000-0000-4000-8000-0000000000b2',
  'e0000000-0000-4000-8000-0000000000a1',
  'E2E Double', 'double', 100.00, 4, 2, 20.00, true
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------
-- Property 2: "E2E No Channel" — the no-payment-channel overlay fixture.
-- No unpaid options, no stripe_connect_accounts row → the public DTO
-- (which derives stripe_charges_enabled from the FK join, NOT the column)
-- reports has_any_payment_channel=false and the widget must show the
-- "not accepting bookings yet" overlay. Pay-now E2E runs on E2E Hotel
-- instead: its column stripe_charges_enabled=true satisfies submitBooking's
-- canCharge gate, and with no connect row the checkout route creates the
-- session on the PLATFORM test account (no stripeAccount param).
-- -----------------------------------------------------------------------
insert into properties (
  id, name, address, description, currency,
  stripe_charges_enabled, settings
)
values (
  'e0000000-0000-4000-8000-0000000000a2',
  'E2E No Channel',
  'Via Test 2, Testville',
  'E2E fixture property — no payment channel',
  'EUR',
  false,
  '{}'::jsonb
)
on conflict (id) do nothing;

insert into rooms (id, property_id, name, type, price, max_guests, active)
values (
  'e0000000-0000-4000-8000-0000000000b3',
  'e0000000-0000-4000-8000-0000000000a2',
  'E2E Room', 'double', 120.00, 2, true
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------
-- Guest: already phone-verified (OTP short-circuit path)
-- -----------------------------------------------------------------------
insert into guests (id, name, email, phone, phone_verified, phone_verified_at, visits_count)
values (
  'e0000000-0000-4000-8000-0000000000c1',
  'E2E Verified',
  'e2e-verified@test.bedly.io',
  '+39 333 0000001',
  true,
  '2026-01-01T00:00:00Z',
  1
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------
-- Wave 3: authenticated-host fixture.
--
-- The auth user is inserted directly into auth.users here (before the
-- demo_access_codes FK INSERT) so the seed is self-contained and CI's
-- sequential "Seed fixtures → pnpm e2e" order works without a separate
-- admin-API step. email_confirmed_at is set so demo-login's
-- generate_link call succeeds. global-setup.ts also calls createUser
-- for the local interactive case (idempotent — duplicate email is
-- silently ignored by global-setup's error filter).
-- -----------------------------------------------------------------------

-- Auth user for the owned-host fixture (magiclink needs confirmed email).
insert into auth.users (
  id, instance_id, aud, role,
  email, encrypted_password,
  email_confirmed_at, confirmation_sent_at,
  confirmation_token, recovery_token,
  email_change_token_new, email_change, email_change_token_current,
  phone, phone_change, phone_change_token,
  reauthentication_token,
  created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  is_super_admin, is_sso_user, deleted_at
)
values (
  'e0000000-0000-4000-8000-00000000d001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'e2e-host@test.bedly.io',
  -- GoTrue scans all token/string columns as non-nullable; NULL causes
  -- "converting NULL to string is unsupported" in generate_link.
  -- Set every optional string column to '' matching createUser output.
  '',
  now(), now(),
  '', '',   -- confirmation_token, recovery_token
  '', '', '', -- email_change_token_new, email_change, email_change_token_current
  '', '', '', -- phone, phone_change, phone_change_token
  '',         -- reauthentication_token
  now(), now(),
  '{"provider":"email","providers":["email"]}',
  '{"email_verified":true}',
  false, false, null
)
on conflict (id) do nothing;

-- Identity row required by GoTrue's generate_link / verifyOtp path.
-- Without this, createUser in global-setup.ts throws "Database error
-- checking email" (GoTrue can't find an identities row for the email).
-- GoTrue's generate_link admin endpoint expects a provider_id equal to the
-- user UUID (sub), not the email address. provider_id=email is the legacy
-- format; current GoTrue (v2) uses UUID sub as provider_id for email provider.
insert into auth.identities (
  provider_id, user_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at
)
values (
  'e0000000-0000-4000-8000-00000000d001',
  'e0000000-0000-4000-8000-00000000d001',
  jsonb_build_object(
    'email', 'e2e-host@test.bedly.io',
    'email_verified', true,
    'phone_verified', false,
    'sub', 'e0000000-0000-4000-8000-00000000d001'
  ),
  'email',
  now(), now(), now()
)
on conflict (provider_id, provider) do nothing;

-- demo-login code for the host (looked up by /api/auth/demo-login).
insert into demo_access_codes (email, code, auth_user_id)
values (
  'e2e-host@test.bedly.io',
  '123456',
  'e0000000-0000-4000-8000-00000000d001'
)
on conflict (email, code) do nothing;

-- Host-owned property (manager routes gate on owner_user_id).
insert into properties (
  id, name, address, description, currency,
  stripe_charges_enabled, owner_user_id, settings
)
values (
  'e0000000-0000-4000-8000-0000000000a3',
  'E2E Manager Hotel',
  'Via Manager 1, Testville',
  'E2E owned fixture',
  'EUR',
  true,
  'e0000000-0000-4000-8000-00000000d001',
  jsonb_build_object(
    'checkInTime',  '15:00',
    'checkOutTime', '11:00',
    'houseRules',   'Existing rules'
  )
)
-- Use DO UPDATE to restore owner_user_id if the auth user was deleted +
-- re-seeded (ON DELETE SET NULL nulled it). Fresh CI runs always INSERT 0 1.
on conflict (id) do update set owner_user_id = excluded.owner_user_id;

insert into rooms (id, property_id, name, type, price, max_guests, active)
values (
  'e0000000-0000-4000-8000-0000000000b4',
  'e0000000-0000-4000-8000-0000000000a3',
  'E2E Manager Room', 'double', 120.00, 4, true
)
on conflict (id) do nothing;
