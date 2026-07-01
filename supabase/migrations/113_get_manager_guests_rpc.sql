-- Migration 113: server-side guests listing for the manager CRM (audit D-4)
--
-- /api/guests fetched ALL bookings for the owner's properties into JS to derive
-- the distinct guest ids + property-name badges, then paginated the guests table
-- with an unbounded `.in("id", [...thousands...])` list — seconds of work at a
-- few thousand bookings/host. This function does the join + aggregation +
-- pagination in one round trip and returns {total, data} as jsonb (so the total
-- is correct even on an out-of-range page).
--
-- Tenant scope is the p_property_ids argument (the route passes the owner's
-- scoped ids). Execute is restricted to service_role — the route calls it via
-- the admin client — so an authenticated user can't invoke it with arbitrary
-- property ids.

CREATE OR REPLACE FUNCTION public.get_manager_guests(
  p_property_ids uuid[],
  p_limit int,
  p_offset int
)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  WITH guest_props AS (
    SELECT
      b.guest_id,
      array_agg(DISTINCT p.name) AS property_names,
      (array_agg(p.id ORDER BY b.created_at ASC))[1] AS primary_property_id
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    JOIN properties p ON p.id = r.property_id
    WHERE r.property_id = ANY(p_property_ids)
      AND b.guest_id IS NOT NULL
    GROUP BY b.guest_id
  ),
  page AS (
    SELECT g.*, gp.property_names, gp.primary_property_id
    FROM guest_props gp
    JOIN guests g ON g.id = gp.guest_id
    ORDER BY g.last_stay DESC NULLS LAST
    LIMIT p_limit OFFSET p_offset
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM guest_props),
    'data', COALESCE((SELECT jsonb_agg(to_jsonb(page.*)) FROM page), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_manager_guests(uuid[], int, int) FROM public;
GRANT EXECUTE ON FUNCTION public.get_manager_guests(uuid[], int, int) TO service_role;
