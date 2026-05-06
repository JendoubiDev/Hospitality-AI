-- 059_submit_booking_search_path.sql
-- Harden submit_booking SECURITY DEFINER function against search_path injection.
-- get_my_property_ids() was already hardened this way in migration 051.

ALTER FUNCTION public.submit_booking(
  p_room_id                      uuid,
  p_guest_id                     uuid,
  p_check_in                     date,
  p_check_out                    date,
  p_total                        numeric,
  p_extras                       jsonb,
  p_has_balance                  boolean,
  p_deposit_amount               numeric,
  p_balance_amount               numeric,
  p_balance_due_at               timestamptz,
  p_payment_policy_snapshot      jsonb,
  p_cancellation_policy_snapshot jsonb,
  p_pay_method                   text,
  p_adults                       integer,
  p_children                     integer,
  p_children_under_age_count     integer
) SET search_path = public, pg_temp;
