-- Migration 092: Atomic gift code redemption RPC
-- Fixes H-3 (TOCTOU race on max_uses counter): the app-level SELECT count → INSERT
-- pattern allows two concurrent requests to both pass the limit check simultaneously.
-- This RPC locks the gift_codes row with FOR UPDATE before counting, so only one
-- request can insert at a time.

CREATE OR REPLACE FUNCTION redeem_gift_code(p_code text, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max_uses   int;
  v_current    int;
BEGIN
  -- Lock the gift_codes row for this transaction to prevent concurrent races.
  SELECT max_uses INTO v_max_uses
  FROM gift_codes
  WHERE code = p_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'not_found');
  END IF;

  -- Count existing redemptions under the same lock.
  SELECT COUNT(*) INTO v_current
  FROM gift_code_redemptions
  WHERE code = p_code;

  IF v_max_uses IS NOT NULL AND v_current >= v_max_uses THEN
    RETURN jsonb_build_object('error', 'limit_reached');
  END IF;

  -- Attempt the insert; the UNIQUE(code, user_id) constraint catches same-user double-redeem.
  BEGIN
    INSERT INTO gift_code_redemptions(code, user_id) VALUES (p_code, p_user_id);
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('error', 'already_redeemed');
  END;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- Only service_role can call this function (called from admin client in the route).
REVOKE ALL ON FUNCTION redeem_gift_code(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION redeem_gift_code(text, uuid) TO service_role;
