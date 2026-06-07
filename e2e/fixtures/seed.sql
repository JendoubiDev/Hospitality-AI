-- E2E fixtures. Idempotent: fixed UUIDs + ON CONFLICT DO NOTHING.
-- All UUIDs start with e0000000 for easy identification and cleanup.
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
  'e0000000-0000-0000-0000-0000000000a1',
  'E2E Hotel',
  'Via Test 1, Testville',
  'E2E fixture property — regression museum',
  'EUR',
  true,
  jsonb_build_object(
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
  'e0000000-0000-0000-0000-0000000000b1',
  'e0000000-0000-0000-0000-0000000000a1',
  'E2E Single', 'single', 80.00, 1, true
)
on conflict (id) do nothing;

-- Room: "E2E Double" — extra-adult surcharge pricing fixture
insert into rooms (id, property_id, name, type, price, max_guests, base_guests, extra_adult_fee, active)
values (
  'e0000000-0000-0000-0000-0000000000b2',
  'e0000000-0000-0000-0000-0000000000a1',
  'E2E Double', 'double', 100.00, 4, 2, 20.00, true
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------
-- Property 2: "E2E Stripe Only" — no unpaid options
-- (stripe_charges_enabled=true on the column, but the public API reads
--  from stripe_connect_accounts; tests hitting /api/property/public will
--  see stripe_charges_enabled=false unless a connect account row is added)
-- -----------------------------------------------------------------------
insert into properties (
  id, name, address, description, currency,
  stripe_charges_enabled, settings
)
values (
  'e0000000-0000-0000-0000-0000000000a2',
  'E2E Stripe Only',
  'Via Test 2, Testville',
  'E2E fixture property — Stripe-only',
  'EUR',
  true,
  '{}'::jsonb
)
on conflict (id) do nothing;

insert into rooms (id, property_id, name, type, price, max_guests, active)
values (
  'e0000000-0000-0000-0000-0000000000b3',
  'e0000000-0000-0000-0000-0000000000a2',
  'E2E Room', 'double', 120.00, 2, true
)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------
-- Guest: already phone-verified (OTP short-circuit path)
-- -----------------------------------------------------------------------
insert into guests (id, name, email, phone, phone_verified, phone_verified_at, visits_count)
values (
  'e0000000-0000-0000-0000-0000000000c1',
  'E2E Verified',
  'e2e-verified@test.bedly.io',
  '+39 333 0000001',
  true,
  now(),
  1
)
on conflict (id) do nothing;
