-- 100_city_tax.sql
-- City tax (Kurtaxe / tassa di soggiorno) — spec 2026-06-06, sub-project 3.
-- Config lives in properties.settings.city_tax (jsonb); the computed amount is
-- snapshotted here at booking time so reports/receipts never re-derive it from
-- mutable settings. collect='online'  → amount is included in bookings.total
-- and charged via Stripe; collect='onsite' → excluded from total, due at arrival.

alter table bookings
  add column if not exists city_tax_amount numeric(10,2),
  add column if not exists city_tax_collect text
    check (city_tax_collect in ('online', 'onsite'));

comment on column bookings.city_tax_amount is
  'Tourist tax snapshot computed at booking time (adult_rate*adults + child_rate*children, per night). NULL = no tax configured / pre-feature / manual booking.';
comment on column bookings.city_tax_collect is
  'How the tax is collected: online (inside total, charged via Stripe) or onsite (excluded from total, due at arrival). NULL when city_tax_amount is NULL.';

-- Extend submit_booking: drop the 16-arg overload and recreate with the two
-- city-tax params (DEFAULTed, so PostgREST named-param calls without them
-- still resolve). Body mirrors 062 (extensions.gen_random_bytes qualifier,
-- SECURITY DEFINER, locked search_path).
DROP FUNCTION IF EXISTS public.submit_booking(
  uuid, uuid, date, date, numeric, jsonb, boolean, numeric, numeric,
  timestamp with time zone, jsonb, jsonb, text, integer, integer, integer
);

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
  p_children_under_age_count integer DEFAULT 0,
  p_city_tax_amount numeric DEFAULT NULL,
  p_city_tax_collect text DEFAULT NULL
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
    adults, children, children_under_age_count,
    city_tax_amount, city_tax_collect
  ) VALUES (
    v_booking_ref, p_room_id, p_guest_id, p_check_in, p_check_out,
    p_total, 0, p_extras, 'direct', 'pending',
    p_cancellation_policy_snapshot, p_payment_policy_snapshot,
    p_adults, p_children, p_children_under_age_count,
    p_city_tax_amount, p_city_tax_collect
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

-- Mirror the grant posture of migration 069: revoke from PUBLIC, anon, authenticated.
-- service_role retains execute by default (schema owner privilege).
REVOKE EXECUTE ON FUNCTION public.submit_booking(
  uuid, uuid, date, date, numeric, jsonb, boolean, numeric, numeric,
  timestamp with time zone, jsonb, jsonb, text, integer, integer, integer,
  numeric, text
) FROM PUBLIC, anon, authenticated;
