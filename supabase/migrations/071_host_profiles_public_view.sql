-- 071_host_profiles_public_view.sql
--
-- host_profiles.host_profiles_select_public allows anon to SELECT * on the
-- table, exposing user_id (= auth.users.id). That UUID is the join key into
-- audit_logs, properties.owner_user_id, and every other per-user table —
-- a full anon dump was one SELECT away.
--
-- Fix: drop the broad anon policy; replace with a narrow view that exposes
-- only the handle (the public-facing slug already in every share URL).
-- Authenticated users (= managers) retain full SELECT via a separate policy.
-- All app-layer callers that resolve a handle use the admin client anyway,
-- so no route changes are needed.

DROP POLICY IF EXISTS "host_profiles_select_public" ON host_profiles;

CREATE POLICY "host_profiles_select_authed" ON host_profiles
  FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE VIEW public_host_handles AS
  SELECT handle FROM host_profiles;

GRANT SELECT ON public_host_handles TO anon;
