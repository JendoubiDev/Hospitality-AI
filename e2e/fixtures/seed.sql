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
-- Role grants — replicate Supabase hosted defaults in the local CLI stack.
--
-- Hosted Supabase blanket-grants the public schema to anon/authenticated/
-- service_role via default privileges (RLS still gates anon/authenticated).
-- The local `supabase start` stack (e2e.yml pins the CLI to `version: latest`)
-- regressed: a newer CLI stopped applying those default grants to tables
-- created by migrations without an explicit GRANT (e.g. 011 stripe_webhook_logs,
-- 068 demo_access_codes). The app's service-role admin client then hit
-- `42501 permission denied`, 500-ing /api/auth/demo-login (auth setup) and the
-- Stripe webhook route — cascading the whole suite to red. Re-granting here is
-- idempotent, e2e-only (never runs against prod), and CLI-version-independent.
-- Runs after migrations (supabase start) but before the specs.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
-- EXECUTE on functions too: the booking RPC submit_booking() is invoked by the
-- widget path and 500s with "permission denied for function submit_booking"
-- without this. The WARNING spam this emits for btree_gist extension functions
-- (owned by a superuser, not grantable) is harmless — psql continues.
grant execute on all functions in schema public to anon, authenticated, service_role;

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
-- Wave 3: authenticated-host fixture — MOVED to e2e/global-setup.ts.
--
-- The host auth user, its demo_access_codes row, the owned "E2E Manager
-- Hotel" property, and "E2E Manager Room" all live in global-setup.ts now.
-- global-setup runs ONCE before any spec/project (including the `setup`
-- login project), AFTER ensureHostUser() creates the auth user via the
-- admin API — so the auth-FK rows resolve there without replicating
-- GoTrue's internal auth.users/auth.identities columns here (fragile).
-- This seed file is intentionally self-contained for the GUEST path only;
-- it has no dependency on the host auth user and can be applied on a fresh
-- DB before global-setup runs.
-- -----------------------------------------------------------------------

-- -----------------------------------------------------------------------
-- #310 Phase 0: external (Google) reviews for the Recensioni surface.
--
-- Seeded on the Wave-3 host-OWNED property (E2E Manager Hotel,
-- e0000000-...a3) so the authenticated demo host sees them in
-- /manager/reviews — NOT the ownerless guest-path E2E Hotel.
--
-- That property is created by e2e/global-setup.ts (after the host auth user
-- exists), which runs BEFORE specs but possibly AFTER this seed file on a
-- fresh DB. To keep seed.sql self-contained + FK-safe in either order, these
-- rows are inserted via INSERT ... SELECT guarded on the property existing:
-- a no-op if a3 isn't present yet, populated once seed.sql is re-applied
-- after global-setup. Idempotent via ON CONFLICT (id).
-- -----------------------------------------------------------------------
insert into reviews (id, property_id, source, rating, comment, reviewer_name, reviewer_photo, external_id, external_created_at, reply_text)
select v.id, v.property_id, v.source, v.rating, v.comment, v.reviewer_name, v.reviewer_photo, v.external_id, v.external_created_at, v.reply_text
from (values
  ('e0000000-0000-4000-8000-00000000e001'::uuid, 'e0000000-0000-4000-8000-0000000000a3'::uuid, 'google', 5,
   'Lovely stay, great host!', 'Anna B.', null::text, 'grev_001', now() - interval '5 days', null::text),
  ('e0000000-0000-4000-8000-00000000e002'::uuid, 'e0000000-0000-4000-8000-0000000000a3'::uuid, 'google', 4,
   'Clean and central.', 'Marco R.', null::text, 'grev_002', now() - interval '12 days', 'Thanks Marco, come back soon!')
) as v(id, property_id, source, rating, comment, reviewer_name, reviewer_photo, external_id, external_created_at, reply_text)
where exists (select 1 from properties p where p.id = v.property_id)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------
-- Plan resolution: getPlanForProperty (#331 M-14) reads the `plan` COLUMN,
-- not settings.plan. The property inserts above set settings.plan but leave
-- the column at its `NOT NULL DEFAULT 'free'` (migration 013), so the
-- regression-museum property resolved to FREE → 10 bookings/month cap. The
-- suite creates many bookings per run, so once desktop exhausts the cap the
-- mobile project's bookings get a 429 and never reach the confirmation screen
-- (every [mobile] booking spec failed at readBookingRef). Sync the column from
-- settings.plan so the seeded plan is what plan resolution actually reads.
update properties
set plan = settings->>'plan'
where (settings->>'plan') in ('pro', 'business', 'enterprise');
