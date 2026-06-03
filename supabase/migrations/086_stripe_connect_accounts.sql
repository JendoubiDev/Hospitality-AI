-- supabase/migrations/086_stripe_connect_accounts.sql
-- Promote Stripe Connect account from per-property column to first-class table
-- owned by the host. Properties point to an account via FK. See spec
-- docs/superpowers/specs/2026-06-02-stripe-connect-host-account-model-design.md

create table public.stripe_connect_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  stripe_account_id text not null unique,
  country text not null,
  business_type text,
  label text,
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  onboarding_status text not null default 'not_started',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.stripe_connect_accounts is
  'Stripe Connect Express accounts owned by hosts. A host (auth.user) can own '
  '1..N accounts — one per legal entity. Properties reference an account via '
  'properties.stripe_connect_account_id.';

create index stripe_connect_accounts_owner_idx
  on public.stripe_connect_accounts (owner_user_id)
  where deleted_at is null;

-- Property FK
alter table public.properties
  add column stripe_connect_account_id uuid
    references public.stripe_connect_accounts(id) on delete set null;

create index properties_stripe_connect_account_idx
  on public.properties (stripe_connect_account_id);

-- updated_at trigger (matches existing pattern in migration 042+)
create or replace function public.set_stripe_connect_accounts_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger stripe_connect_accounts_updated_at
  before update on public.stripe_connect_accounts
  for each row execute function public.set_stripe_connect_accounts_updated_at();

-- RLS
alter table public.stripe_connect_accounts enable row level security;

create policy "owners read own accounts"
  on public.stripe_connect_accounts for select
  using (owner_user_id = auth.uid());

create policy "owners update own accounts"
  on public.stripe_connect_accounts for update
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

-- No INSERT/DELETE policies for authenticated users: service role only.
-- Account creation happens via the /api/stripe/connect/accounts POST route
-- which uses createAdminClient() after the Stripe API call succeeds.

-- Country helper for backfill
create or replace function public.extract_country_from_address(address jsonb)
returns text language sql immutable as $$
  select coalesce(
    address ->> 'country',
    address ->> 'country_code',
    case
      when address ->> 'postal_code' ~ '^[0-9]{5}$' then 'IT'
      when address ->> 'postal_code' ~ '^[0-9]{4}$' then 'CH'
      else null
    end,
    'IT'
  );
$$;

-- Backfill: every existing property with a stripe_account_id gets a matching
-- stripe_connect_accounts row, then the FK is populated. Idempotent — re-run
-- safe via NOT EXISTS guards.
insert into public.stripe_connect_accounts
  (owner_user_id, stripe_account_id, country, business_type,
   charges_enabled, payouts_enabled, onboarding_status, label)
select distinct on (p.stripe_account_id)
  p.owner_user_id,
  p.stripe_account_id,
  -- properties.address is text (free-form), not jsonb. Wrap it as a jsonb
  -- object so the helper's coalesce/postal-code branches no-op cleanly and
  -- fall through to the 'IT' default. The country is corrected to the real
  -- value by the Stripe account-status sync once onboarding completes.
  public.extract_country_from_address(jsonb_build_object('address_text', p.address)),
  'individual',
  coalesce(p.stripe_charges_enabled, false),
  coalesce(p.stripe_payouts_enabled, false),
  coalesce(p.stripe_onboarding_status, 'not_started'),
  p.name
from public.properties p
where p.stripe_account_id is not null
  -- Skip orphan rows with no owner (legacy/dev fixtures on staging). A
  -- Connect account must belong to a host; orphans can't be migrated.
  and p.owner_user_id is not null
  and not exists (
    select 1 from public.stripe_connect_accounts s
    where s.stripe_account_id = p.stripe_account_id
  );

update public.properties p
   set stripe_connect_account_id = s.id
  from public.stripe_connect_accounts s
 where p.stripe_account_id = s.stripe_account_id
   and p.stripe_connect_account_id is null;
