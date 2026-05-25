import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getRooms(propertyId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("rooms")
    .select("*, room_rate_periods(id, start_date, end_date, nightly_price, weekend_price, recurring_yearly)")
    .eq("active", true)
    .order("price");
  if (propertyId) {
    query = query.eq("property_id", propertyId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getAvailableRooms(checkIn: string, checkOut: string, propertyId?: string) {
  // Use admin client to bypass RLS. Two reasons:
  // 1) The booking widget is public — anon callers can't see other tenants'
  //    rooms via the rooms_select policy, but they SHOULD see rooms for the
  //    propertyId they're booking against.
  // 2) Manager session: when a logged-in manager opens another property's
  //    widget link (e.g. testing Nadia's widget while signed in as a
  //    different owner), get_my_property_ids() returns only their own
  //    properties — so allRooms = [] and every date shows "no rooms."
  // Property-scoping is enforced explicitly via .eq("property_id", ...) on
  // rooms and via .in("room_id", roomIds) on bookings, which is the actual
  // tenant boundary the RLS policy was protecting.
  const supabase = createAdminClient();
  let roomsQuery = supabase
    .from("rooms")
    .select("*, room_rate_periods(id, start_date, end_date, nightly_price, weekend_price, recurring_yearly)")
    .eq("active", true)
    .order("price");
  if (propertyId) {
    roomsQuery = roomsQuery.eq("property_id", propertyId);
  }
  const { data: allRooms, error: roomsError } = await roomsQuery;
  if (roomsError) throw roomsError;
  if (!allRooms || allRooms.length === 0) return [];

  const roomIds = allRooms.map((r) => r.id);

  // Two sources of "this room is taken" — direct bookings + OTA-imported
  // iCal blocks (Booking.com, Airbnb, ...). The widget must respect both,
  // otherwise it can sell dates already reserved on Booking.com and
  // double-book the host.
  const [bookingsRes, blocksRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("room_id")
      .in("room_id", roomIds)
      .in("status", ["confirmed", "checked-in"])
      .lt("check_in", checkOut)
      .gt("check_out", checkIn),
    supabase
      .from("ical_blocks")
      .select("room_id")
      .in("room_id", roomIds)
      .lt("check_in", checkOut)
      .gt("check_out", checkIn),
  ]);
  if (bookingsRes.error) throw bookingsRes.error;
  if (blocksRes.error) throw blocksRes.error;

  const blockedIds = new Set<string>();
  for (const b of bookingsRes.data ?? []) blockedIds.add(b.room_id as string);
  for (const b of blocksRes.data ?? []) blockedIds.add(b.room_id as string);
  return allRooms.filter((r) => !blockedIds.has(r.id));
}
