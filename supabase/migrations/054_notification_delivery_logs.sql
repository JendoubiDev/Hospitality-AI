create table if not exists public.notification_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  channel text not null check (channel in ('in_app', 'push', 'email', 'sms', 'whatsapp')),
  category text not null,
  recipient text,
  status text not null check (status in ('queued', 'sent', 'failed', 'retrying', 'skipped')),
  provider text,
  error_message text,
  attempt integer not null default 1 check (attempt > 0),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  created_at timestamptz not null default now()
);

alter table public.notification_delivery_logs enable row level security;
alter table public.notification_delivery_logs force row level security;

drop policy if exists notification_delivery_logs_service_role_all on public.notification_delivery_logs;
create policy notification_delivery_logs_service_role_all
  on public.notification_delivery_logs
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create index if not exists notification_delivery_logs_property_created_idx
  on public.notification_delivery_logs (property_id, created_at desc);
create index if not exists notification_delivery_logs_status_created_idx
  on public.notification_delivery_logs (status, created_at desc);
