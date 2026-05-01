-- #92: atomic booking + payment creation
-- Replaces the application-level delete-on-catch rollback in submitBooking
-- with a single PL/pgSQL transaction that either creates both rows or neither.
-- SECURITY DEFINER runs as the migration owner so RLS does not block the insert.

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
  p_pay_method                  text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_booking_id  uuid;
  v_booking_ref text;
BEGIN
  -- CSPRNG booking ref: same format as the TypeScript version (CS-XXXXXXXX hex)
  v_booking_ref := 'CS-' || upper(encode(gen_random_bytes(4), 'hex'));

  INSERT INTO bookings (
    booking_ref, room_id, guest_id, check_in, check_out,
    total, paid, extras, channel, status,
    cancellation_policy_snapshot, payment_policy_snapshot
  ) VALUES (
    v_booking_ref, p_room_id, p_guest_id, p_check_in, p_check_out,
    p_total, 0, p_extras, 'direct', 'pending',
    p_cancellation_policy_snapshot, p_payment_policy_snapshot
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

COMMENT ON FUNCTION submit_booking IS
  'Atomically inserts a booking row and its payment schedule. Replaces the application-level delete-on-catch rollback.';
