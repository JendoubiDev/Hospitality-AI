-- ============================================================
-- MEDIUM SECURITY FIXES — Migration 013
-- ============================================================
-- Addresses the following issues:
--   M-10: Add owner_user_id, plan, stripe_customer_id columns to properties
--   M-15: Fix RLS on guests table — scope SELECT via bookings join
-- ============================================================


-- ============================================================
-- M-10: Add missing columns to properties table
-- ============================================================
-- owner_user_id: dedicated column for the owning auth user (previously only
--   stored inside the JSONB settings blob, which is fragile and unindexed).
-- plan: billing plan ('free', 'pro', 'business').
-- stripe_customer_id: Stripe customer ID for the property owner.

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS stripe_customer_id text;

-- Index for fast property lookup by owner (replaces JSONB containment scan)
CREATE INDEX IF NOT EXISTS idx_properties_owner_user_id
  ON properties(owner_user_id);

-- Back-fill owner_user_id from existing settings JSONB where available.
-- Safe to run multiple times (UPDATE only touches rows where it is NULL).
UPDATE properties
SET owner_user_id = (settings->>'owner_user_id')::uuid
WHERE owner_user_id IS NULL
  AND settings->>'owner_user_id' IS NOT NULL;


-- ============================================================
-- M-15: Fix RLS policy on guests table
-- ============================================================
-- The previous policy (if any) exposed all guests to any authenticated user.
-- Replace with a policy that only allows a manager to SELECT guests who have
-- made at least one booking at their property.

-- Drop any existing blanket guest SELECT policies
DROP POLICY IF EXISTS "manager_all"        ON guests;
DROP POLICY IF EXISTS "guests_select"      ON guests;
DROP POLICY IF EXISTS "guests_via_bookings" ON guests;

CREATE POLICY "guests_via_bookings" ON guests
  FOR SELECT
  USING (
    id IN (
      SELECT DISTINCT b.guest_id
      FROM bookings b
      JOIN rooms r ON r.id = b.room_id
      JOIN properties p ON p.id = r.property_id
      WHERE p.owner_user_id = auth.uid()
    )
  );
