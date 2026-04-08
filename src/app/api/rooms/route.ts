import { NextRequest, NextResponse } from "next/server";
import { getRooms, getAvailableRooms } from "@/lib/data/rooms";

export async function GET(request: NextRequest) {
  const checkIn = request.nextUrl.searchParams.get("checkIn");
  const checkOut = request.nextUrl.searchParams.get("checkOut");

  const rooms =
    checkIn && checkOut
      ? await getAvailableRooms(checkIn, checkOut)
      : await getRooms();

  return NextResponse.json(rooms);
}
