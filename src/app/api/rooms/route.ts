import { NextRequest, NextResponse } from "next/server";
import { getRooms, getAvailableRooms } from "@/lib/data/rooms";

export async function GET(request: NextRequest) {
  const checkIn = request.nextUrl.searchParams.get("checkIn");
  const checkOut = request.nextUrl.searchParams.get("checkOut");
  const all = request.nextUrl.searchParams.get("all");

  if (all === "true") {
    // Return all rooms (for manager)
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const supabase = createAdminClient();
    const { data } = await supabase.from("rooms").select("*").order("price");
    return NextResponse.json(data || []);
  }

  const rooms =
    checkIn && checkOut
      ? await getAvailableRooms(checkIn, checkOut)
      : await getRooms();

  return NextResponse.json(rooms);
}
