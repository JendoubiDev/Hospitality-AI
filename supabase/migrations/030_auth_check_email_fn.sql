-- Auth v2: lookup function for POST /api/auth/check-email.
-- Returns { exists, authMethod } for a given email. Wrapped in security-definer
-- RPC because auth.users is not directly selectable from anon/authenticated roles
-- and supabase.auth.admin.listUsers() has no email filter.

create or replace function public.auth_check_email(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  u auth.users%rowtype;
  has_email boolean;
  has_google boolean;
begin
  select * into u from auth.users where lower(email) = lower(p_email) limit 1;

  if not found then
    return jsonb_build_object('exists', false);
  end if;

  select exists(
    select 1 from auth.identities where user_id = u.id and provider = 'email'
  ) into has_email;

  select exists(
    select 1 from auth.identities where user_id = u.id and provider = 'google'
  ) into has_google;

  return jsonb_build_object(
    'exists', true,
    'authMethod', case when has_email then 'otp' else 'google' end
  );
end;
$$;

revoke all on function public.auth_check_email(text) from public, anon, authenticated;
grant execute on function public.auth_check_email(text) to service_role;
