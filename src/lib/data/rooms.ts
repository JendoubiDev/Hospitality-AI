import { createClient } from "@/lib/supabase/server";

export async function getRooms() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("active", true)
    .order("price");
  if (error) throw error;
  return data;
}

export async function getAvailableRooms(checkIn: string, checkOut: string) {
  const supabase = await createClient();
  const { data: allRooms, error: roomsError } = await supabase
    .from("rooms")
    .select("*")
    .eq("active", true)
    .order("price");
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
