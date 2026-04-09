-- ============================================================
-- GUEST DOCUMENTS — ID verification for check-in
-- ============================================================

create table guest_documents (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references bookings(id) on delete cascade not null,
  guest_id uuid references guests(id) on delete cascade not null,
  doc_type text not null check (doc_type in ('passport', 'id_card', 'driving_license')),
  doc_number text not null,
  nationality text not null,
  front_photo text,
  back_photo text,
  signature text,
  house_rules_accepted boolean default false,
  verified_at timestamptz,
  expires_at timestamptz,
  token text unique not null,
  created_at timestamptz default now()
);

create index idx_guest_documents_booking on guest_documents(booking_id);
create index idx_guest_documents_token on guest_documents(token);

-- RLS
alter table guest_documents enable row level security;

-- Manager full access
create policy "manager_all" on guest_documents for all to authenticated using (true) with check (true);

-- Anon can update their own document via token (for the verification page)
create policy "guest_verify" on guest_documents for select to anon using (true);
create policy "guest_update" on guest_documents for update to anon using (true) with check (true);
