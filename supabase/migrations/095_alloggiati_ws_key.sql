-- 095_alloggiati_ws_key.sql
-- Alloggiati Web Web Service requires THREE credentials: Utente, Password and
-- a WsKey (a long key the host generates in the Alloggiati portal under
-- "Gestione Certificati"). The client previously only stored user+password and
-- could never authenticate. See 2026-06-05-alloggiati-ws-client-fix.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS alloggiati_ws_key TEXT;
