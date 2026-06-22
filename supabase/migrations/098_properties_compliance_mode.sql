-- 098_properties_compliance_mode.sql
-- Explicit host choice for Questura registration (Alloggiati Web):
--   'auto'   → Bedly submits the schedina before releasing the access code (hard gate)
--   'manual' → host registers guests themselves on the portal; the code releases
--              on document completeness alone (assisted tracciato download in UI)
-- Backfill preserves today's implicit behaviour exactly: properties with
-- complete Alloggiati credentials were gated → 'auto'; everyone else → 'manual'.

ALTER TABLE properties ADD COLUMN IF NOT EXISTS compliance_mode text NOT NULL DEFAULT 'manual'
  CHECK (compliance_mode IN ('auto', 'manual'));

UPDATE properties SET compliance_mode = 'auto'
  WHERE alloggiati_ws_user IS NOT NULL
    AND alloggiati_ws_password IS NOT NULL
    AND alloggiati_ws_key IS NOT NULL;

COMMENT ON COLUMN properties.compliance_mode IS
  'auto = Bedly submits Alloggiati Web schedina before releasing access code; manual = host registers guests themselves, code releases on document completeness.';
