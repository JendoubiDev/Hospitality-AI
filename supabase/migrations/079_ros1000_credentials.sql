-- ROS 1000 (Registro Ospiti Strutture) credentials per property.
-- ROS 1000 is the Tuscany regional guest-reporting system operated by
-- Regione Toscana, separate from the national Alloggiati Web portal.
-- Properties in Tuscany (region_code = 'TOS') must submit to BOTH systems.
--
-- ros1000_ws_user / ros1000_ws_password: credentials issued by Regione Toscana
-- ros1000_structure_code: unique structure identifier assigned at registration
--   (codice struttura, required in every schedule submission)

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS ros1000_ws_user        TEXT,
  ADD COLUMN IF NOT EXISTS ros1000_ws_password    TEXT,
  ADD COLUMN IF NOT EXISTS ros1000_structure_code TEXT,
  ADD COLUMN IF NOT EXISTS region_code            TEXT;

-- Index for the "Tuscany property" check in releaseAccessCodeIfReady
CREATE INDEX IF NOT EXISTS idx_properties_region_code
  ON properties (region_code)
  WHERE region_code IS NOT NULL;
