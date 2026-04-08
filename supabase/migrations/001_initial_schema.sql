-- ============================================================
-- BOOKING SYSTEM — Initial Schema
-- ============================================================

-- Properties
create table properties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  description text,
  photos text[] default '{}',
  settings jsonb default '{}',
  created_at timestamptz default now()
);

-- Rooms
create table rooms (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references properties(id) on delete cascade not null,
  name text not null,
  type text not null,
  price numeric(10,2) not null,
  max_guests int not null default 2,
  size_sqm int,
  amenities text[] default '{}',
  photos text[] default '{}',
  description text,
  emoji text,
  active boolean default true,
  created_at timestamptz default now()
);

-- Guests
create table guests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  phone text,
  language text default 'en',
  visits_count int default 0,
  last_stay date,
  notes text,
  created_at timestamptz default now()
);

-- Extras
create table extras (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references properties(id) on delete cascade not null,
  name text not null,
  price numeric(10,2) not null,
  unit text not null check (unit in ('person/night','night','one-way','flat')),
  icon text,
  active boolean default true,
  created_at timestamptz default now()
);

-- Bookings
create table bookings (
  id uuid primary key default gen_random_uuid(),
  booking_ref text unique not null,
  room_id uuid references rooms(id) not null,
  guest_id uuid references guests(id) not null,
  check_in date not null,
  check_out date not null,
  status text not null default 'confirmed'
    check (status in ('pending','confirmed','checked-in','checked-out','cancelled')),
  total numeric(10,2) not null,
  paid numeric(10,2) default 0,
  extras jsonb default '[]',
  channel text default 'direct',
  created_at timestamptz default now()
);

-- Payments
create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references bookings(id) on delete cascade not null,
  amount numeric(10,2) not null,
  method text,
  stripe_id text,
  status text default 'pending',
  created_at timestamptz default now()
);

-- Tasks
create table tasks (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references properties(id) on delete cascade not null,
  type text,
  description text not null,
  assignee text,
  due_date timestamptz,
  status text default 'pending'
    check (status in ('pending','in-progress','done')),
  priority text default 'medium'
    check (priority in ('low','medium','high')),
  created_at timestamptz default now()
);

-- Expenses
create table expenses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references properties(id) on delete cascade not null,
  booking_id uuid references bookings(id),
  category text not null,
  amount numeric(10,2) not null,
  description text,
  date date not null default current_date,
  created_at timestamptz default now()
);

-- ============================================================
-- INDEXES
-- ============================================================
create index idx_bookings_room_dates on bookings(room_id, check_in, check_out);
create index idx_bookings_status on bookings(status);
create index idx_guests_email on guests(email);
create index idx_rooms_property on rooms(property_id);
create index idx_tasks_property_status on tasks(property_id, status);

-- ============================================================
-- AVAILABILITY CHECK FUNCTION
-- ============================================================
create or replace function check_room_availability(
  p_room_id uuid,
  p_check_in date,
  p_check_out date
) returns boolean as $$
begin
  return not exists (
    select 1 from bookings
    where room_id = p_room_id
      and status in ('confirmed', 'checked-in')
      and check_in < p_check_out
      and check_out > p_check_in
  );
end;
$$ language plpgsql;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table properties enable row level security;
alter table rooms enable row level security;
alter table guests enable row level security;
alter table extras enable row level security;
alter table bookings enable row level security;
alter table payments enable row level security;
alter table tasks enable row level security;
alter table expenses enable row level security;

-- Authenticated users (manager) get full access
create policy "manager_all" on properties for all to authenticated using (true) with check (true);
create policy "manager_all" on rooms for all to authenticated using (true) with check (true);
create policy "manager_all" on guests for all to authenticated using (true) with check (true);
create policy "manager_all" on extras for all to authenticated using (true) with check (true);
create policy "manager_all" on bookings for all to authenticated using (true) with check (true);
create policy "manager_all" on payments for all to authenticated using (true) with check (true);
create policy "manager_all" on tasks for all to authenticated using (true) with check (true);
create policy "manager_all" on expenses for all to authenticated using (true) with check (true);

-- Public read access for rooms and extras (booking widget)
create policy "public_read_rooms" on rooms for select to anon using (active = true);
create policy "public_read_extras" on extras for select to anon using (active = true);
