create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  feature text not null,
  model text not null,
  property_id uuid references public.properties(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  context jsonb not null default '{}'::jsonb,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  total_tokens integer not null default 0 check (total_tokens >= 0),
  cost_estimate_usd numeric(12, 6),
  status text not null check (status in ('success', 'failed', 'fallback_used')),
  error_message text,
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  request_started_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.ai_usage_logs enable row level security;
alter table public.ai_usage_logs force row level security;

drop policy if exists ai_usage_logs_service_role_all on public.ai_usage_logs;
create policy ai_usage_logs_service_role_all
  on public.ai_usage_logs
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create index if not exists ai_usage_logs_property_started_idx
  on public.ai_usage_logs (property_id, request_started_at desc);
create index if not exists ai_usage_logs_feature_started_idx
  on public.ai_usage_logs (feature, request_started_at desc);
create index if not exists ai_usage_logs_status_started_idx
  on public.ai_usage_logs (status, request_started_at desc);

