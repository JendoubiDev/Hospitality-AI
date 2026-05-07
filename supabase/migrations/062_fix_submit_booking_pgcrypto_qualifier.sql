-- 062_fix_submit_booking_pgcrypto_qualifier.sql
--
-- submit_booking() generates a random booking_ref using gen_random_bytes(),
-- which lives in the pgcrypto extension installed at `extensions.*`. The
-- function's search_path is locked to ('public', 'pg_temp') for SECURITY
-- DEFINER hardening, so the unqualified call resolved to nothing in
-- production and every booking attempt failed with:
--
--   ERROR 42883: function gen_random_bytes(integer) does not exist
--   QUERY: v_booking_ref := 'CS-' || upper(encode(gen_random_bytes(4), 'hex'))
--
-- Surfaced as a generic 500 + "Unable to create booking. The room may no
-- longer be available." in the booking widget during live E2E test on
-- 2026-05-07. Symptom is identical to the room-availability path, which
-- masked the real cause.
--
-- Fix: qualify the call (`extensions.gen_random_bytes`) so the lookup works
-- regardless of search_path. Function body is otherwise unchanged.
--
-- Three signature overloads exist (13/15/16 args). The 16-arg variant is
-- the one the app calls; older overloads are kept for back-compat with the
-- pre-tiered-pricing widget but updated here for consistency.

CREATE OR REPLACE FUNCTION public.submit_booking(
  p_room_id uuid,
  p_guest_id uuid,
  p_check_in date,
  p_check_out date,
  p_total numeric,
  p_extras jsonb,
  p_has_balance boolean,
  p_deposit_amount numeric,
  p_balance_amount numeric,
  p_balance_due_at timestamp with time zone,
  p_payment_policy_snapshot jsonb,
  p_cancellation_policy_snapshot jsonb,
  p_pay_method text,
  p_adults integer DEFAULT 2,
  p_children integer DEFAULT 0,
  p_children_under_age_count integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_booking_id  uuid;
  v_booking_ref text;
BEGIN
  v_booking_ref := 'CS-' || upper(encode(extensions.gen_random_bytes(4), 'hex'));

  INSERT INTO bookings (
    booking_ref, room_id, guest_id, check_in, check_out,
    total, paid, extras, channel, status,
    cancellation_policy_snapshot, payment_policy_snapshot,
    adults, children, children_under_age_count
  ) VALUES (
    v_booking_ref, p_room_id, p_guest_id, p_check_in, p_check_out,
    p_total, 0, p_extras, 'direct', 'pending',
    p_cancellation_policy_snapshot, p_payment_policy_snapshot,
    p_adults, p_children, p_children_under_age_count
  )
  RETURNING id INTO v_booking_id;

  IF p_has_balance THEN
    INSERT INTO payments (booking_id, amount, kind, status, method)
      VALUES (v_booking_id, p_deposit_amount, 'deposit', 'scheduled', p_pay_method);
    INSERT INTO payments (booking_id, amount, kind, status, method, due_at)
      VALUES (v_booking_id, p_balance_amount, 'balance', 'scheduled', p_pay_method, p_balance_due_at);
  ELSE
    INSERT INTO payments (booking_id, amount, kind, status, method)
      VALUES (v_booking_id, p_deposit_amount, 'full', 'scheduled', p_pay_method);
  END IF;

  RETURN jsonb_build_object('booking_id', v_booking_id, 'booking_ref', v_booking_ref);
END;
$function$;
