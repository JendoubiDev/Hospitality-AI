-- 069_revoke_submit_booking_public.sql
--
-- submit_booking() is SECURITY DEFINER, meaning it executes with the
-- privileges of the migration owner (service_role). PostgreSQL's default
-- is to GRANT EXECUTE TO PUBLIC on new functions, so any caller holding the
-- anon key can POST /rest/v1/rpc/submit_booking and create bookings with
-- attacker-chosen amounts, bypassing Zod validation, price recompute, rate
-- limits, and ownership checks in the API layer.
--
-- All legitimate callers go through /api/bookings/submit → service_role admin
-- client, so revoking public execute has zero app-layer impact.
--
-- Three overloads exist (13-arg original, 15-arg adults/children, 16-arg
-- children_under_age). All three are revoked for consistency.

-- 13-arg overload (042_submit_booking_rpc.sql)
REVOKE EXECUTE ON FUNCTION public.submit_booking(
  uuid, uuid, date, date, numeric, jsonb, boolean,
  numeric, numeric, timestamptz, jsonb, jsonb, text
) FROM PUBLIC, anon, authenticated;

-- 15-arg overload (045_submit_booking_adults_children.sql)
REVOKE EXECUTE ON FUNCTION public.submit_booking(
  uuid, uuid, date, date, numeric, jsonb, boolean,
  numeric, numeric, timestamptz, jsonb, jsonb, text,
  integer, integer
) FROM PUBLIC, anon, authenticated;

-- 16-arg overload (049/062 — the one the widget actually calls)
REVOKE EXECUTE ON FUNCTION public.submit_booking(
  uuid, uuid, date, date, numeric, jsonb, boolean,
  numeric, numeric, timestamptz, jsonb, jsonb, text,
  integer, integer, integer
) FROM PUBLIC, anon, authenticated;
