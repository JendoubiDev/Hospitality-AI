import { createClient } from "@/lib/supabase/server";

export async function getRooms(propertyId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("rooms")
    .select("*")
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
  const supabase = await createClient();
  let roomsQuery = supabase
    .from("rooms")
    .select("*")
    .eq("active", true)
    .order("price");
  if (propertyId) {
    roomsQuery = roomsQuery.eq("property_id", propertyId);
  }
  const { data: allRooms, error: roomsError } = await roomsQuery;
  if (roomsError) throw roomsError;

  const { data: conflicting, error: bookingsError } = await supabase
    .from("bookings")
    .select("room_id")
    .in("status", ["confirmed", "checked-in"])
    .lt("check_in", checkOut)
    .gt("check_out", checkIn);
  if (bookingsError) throw bookingsError;

  const blockedIds = new Set(conflicting.map((b) => b.room_id));
  return allRooms.filter((r) => !blockedIds.has(r.id));
}
