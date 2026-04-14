-- Marketing consent columns on guests table
ALTER TABLE guests ADD COLUMN IF NOT EXISTS marketing_consent boolean DEFAULT false;
ALTER TABLE guests ADD COLUMN IF NOT EXISTS marketing_consent_at timestamptz;
