-- Phase 3: dormant per-unit billing engine.
-- billing_model discriminates which pricing model a property is billed under.
-- Default 'legacy' → every existing row keeps today's fixed-plan behaviour.
-- price_locked_until is the grandfathering marker: added now, populated at launch.
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS billing_model text NOT NULL DEFAULT 'legacy';

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS price_locked_until timestamptz;

-- Guardrail: only the two known values are valid.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'properties_billing_model_check'
  ) THEN
    ALTER TABLE properties
      ADD CONSTRAINT properties_billing_model_check
      CHECK (billing_model IN ('legacy', 'per_unit'));
  END IF;
END$$;
