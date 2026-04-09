-- Team members (collaborators)
create table team_members (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references properties(id) on delete cascade not null,
  name text not null,
  email text unique not null,
  phone text,
  role text not null default 'collaborator' check (role in ('manager','collaborator')),
  permissions text[] default '{tasks}',
  auth_user_id uuid references auth.users(id),
  active boolean default true,
  created_at timestamptz default now()
);

-- Add references to tasks
alter table tasks add column if not exists assignee_id uuid references team_members(id);
alter table tasks add column if not exists room_id uuid references rooms(id);
alter table tasks add column if not exists booking_id uuid references bookings(id);
