-- get_my_property_ids() drove RLS for rooms / bookings / messages, but it
-- only matched properties via settings->>'owner_user_id'. New properties
-- created through POST /api/properties land with owner_user_id on the
-- column (introduced in migration 013) and settings carrying just { plan },
-- so the function silently dropped them and any insert that referenced
-- their property_id failed RLS with "new row violates row-level security
-- policy for table rooms".
--
-- Read from both paths. Column wins; the JSONB path stays for legacy rows
-- that pre-date the column migration and never got back-filled.

CREATE OR REPLACE FUNCTION public.get_my_property_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT id FROM properties
  WHERE owner_user_id = auth.uid()
     OR (settings->>'owner_user_id')::text = auth.uid()::text
  UNION
  SELECT property_id FROM team_members
  WHERE auth_user_id = auth.uid() AND active = true
$$;
