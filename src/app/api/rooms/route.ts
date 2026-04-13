import { NextRequest, NextResponse } from "next/server";
import { getRooms, getAvailableRooms } from "@/lib/data/rooms";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET(request: NextRequest) {
  const checkIn = request.nextUrl.searchParams.get("checkIn");
  const checkOut = request.nextUrl.searchParams.get("checkOut");
  const all = request.nextUrl.searchParams.get("all");
  const propertyId = request.nextUrl.searchParams.get("propertyId");

  if (all === "true") {
    // Manager-only: return all rooms — requires authentication
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const { data } = await supabase.from("rooms").select("*").order("price");
    return NextResponse.json(data || []);
  }

  // Public: booking widget needs rooms by propertyId/dates
  const rooms =
    checkIn && checkOut
      ? await getAvailableRooms(checkIn, checkOut, propertyId || undefined)
      : await getRooms(propertyId || undefined);

  return NextResponse.json(rooms);
}
