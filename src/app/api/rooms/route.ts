import { NextRequest, NextResponse } from "next/server";
import { getRooms, getAvailableRooms } from "@/lib/data/rooms";

export async function GET(request: NextRequest) {
  const checkIn = request.nextUrl.searchParams.get("checkIn");
  const checkOut = request.nextUrl.searchParams.get("checkOut");
  const all = request.nextUrl.searchParams.get("all");
  const propertyId = request.nextUrl.searchParams.get("propertyId");

  if (all === "true") {
    // Return all rooms (for manager) — RLS filters by property
    const { createApiClient } = await import("@/lib/supabase/api-client");
    const supabase = await createApiClient();
    const { data } = await supabase.from("rooms").select("*").order("price");
    return NextResponse.json(data || []);
  }

  const rooms =
    checkIn && checkOut
      ? await getAvailableRooms(checkIn, checkOut, propertyId || undefined)
      : await getRooms(propertyId || undefined);

  return NextResponse.json(rooms);
}
