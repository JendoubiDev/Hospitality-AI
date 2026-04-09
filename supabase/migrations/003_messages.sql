-- ============================================================
-- MESSAGES — Real-time chat between guests and manager
-- ============================================================

create table messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references bookings(id) on delete cascade,
  property_id uuid references properties(id) on delete cascade not null,
  guest_id uuid references guests(id),
  sender text not null check (sender in ('guest', 'manager', 'ai')),
  content text not null,
  channel text default 'web',
  read boolean default false,
  created_at timestamptz default now()
);

create index idx_messages_property on messages(property_id, created_at desc);
create index idx_messages_booking on messages(booking_id, created_at);

alter table messages enable row level security;
create policy "manager_all" on messages for all to authenticated using (true) with check (true);
create policy "guest_read" on messages for select to anon using (true);
create policy "guest_insert" on messages for insert to anon with check (true);

-- Enable realtime
alter publication supabase_realtime add table messages;
