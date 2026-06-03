-- Team member property scope (per-property collaborator access).
--
-- NULL property_ids = access to ALL of the inviter's properties (legacy/default).
-- Non-null = collaborator only sees listed property UUIDs.
--
-- The existing property_id column (single FK) continues to be the
-- "primary" property for display purposes. property_ids controls the
-- access-control filter in getScopedPropertyIds / getOwnedPropertyIds.

ALTER TABLE team_members ADD COLUMN IF NOT EXISTS property_ids uuid[] DEFAULT NULL;

COMMENT ON COLUMN team_members.property_ids IS
  'NULL = access to all properties owned by the inviter (legacy behaviour). '
  'Non-null = scoped to listed property UUIDs only. '
  'Takes precedence over property_id for access-control filtering.';

-- No RLS change needed: team_members RLS already scopes to the owning
-- manager via property_id. The new column is a filter applied in app
-- logic (getScopedPropertyIds), not at the RLS layer.
