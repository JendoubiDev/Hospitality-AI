-- Migration 107: Grant service_role table privileges on demo_access_codes
--
-- Migration 068 enabled (and FORCEd) RLS on demo_access_codes with no policies,
-- on the assumption that "only service-role bypasses RLS so the admin client can
-- read/update". That is true for RLS, but RLS bypass does NOT confer table-level
-- GRANT privileges. Hosted Supabase ships a blanket `GRANT ... TO service_role`
-- on the public schema, so it works there — but a fresh Postgres that applies
-- only these migrations (CI e2e) has no such grant, so /api/auth/demo-login fails
-- with: "permission denied for table demo_access_codes" (SQLSTATE 42501),
-- which cascades into every e2e booking/manager test (no host session).
--
-- The route SELECTs (lookup by email+code) and UPDATEs (last_used_at). Grant the
-- standard service_role privileges so behaviour matches hosted Supabase. Idempotent.

GRANT SELECT, INSERT, UPDATE, DELETE ON public.demo_access_codes TO service_role;
