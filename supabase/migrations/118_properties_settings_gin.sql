-- P2 / audit E-11: GIN index for the JSONB owner-lookup on properties.settings.
--
-- The Stripe webhook resolves a property owner with
--   .contains("settings", { owner_user_id }) → settings @> '{"owner_user_id":…}'
-- (src/app/api/stripe/webhook/route.ts). Without a GIN index that containment
-- query is a sequential scan over all properties on every such webhook — fine
-- at pilot scale, a bottleneck as the tenant count grows. jsonb_path_ops is the
-- smaller/faster operator class for the @> containment this query uses.
CREATE INDEX IF NOT EXISTS idx_properties_settings_gin
  ON properties USING gin (settings jsonb_path_ops);
