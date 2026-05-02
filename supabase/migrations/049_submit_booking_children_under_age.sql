-- #tiered-pricing: extend submit_booking RPC to persist
-- children_under_age_count, captured by the widget when the room has
-- a free-under-age threshold set. Default 0 keeps any unmigrated
-- caller backward-compatible.

CREATE OR REPLACE FUNCTION submit_booking(
  p_room_id                     uuid,
  p_guest_id                    uuid,
  p_check_in                    date,
  p_check_out                   date,
  p_total                       numeric,
  p_extras                      jsonb,
  p_has_balance                 boolean,
  p_deposit_amount              numeric,
  p_balance_amount              numeric,
  p_balance_due_at              timestamptz,
  p_payment_policy_snapshot     jsonb,
  p_cancellation_policy_snapshot jsonb,
  p_pay_method                  text,
  p_adults                      integer DEFAULT 2,
  p_children                    integer DEFAULT 0,
  p_children_under_age_count    integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_booking_id  uuid;
  v_booking_ref text;
BEGIN
  v_booking_ref := 'CS-' || upper(encode(gen_random_bytes(4), 'hex'));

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
$$;
