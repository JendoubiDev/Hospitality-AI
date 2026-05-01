import { NextRequest, NextResponse } from "next/server";
import { getRooms, getAvailableRooms } from "@/lib/data/rooms";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";

export async function GET(request: NextRequest) {
  try {
    const checkIn = request.nextUrl.searchParams.get("checkIn");
    const checkOut = request.nextUrl.searchParams.get("checkOut");
    const all = request.nextUrl.searchParams.get("all");
    const propertyId = request.nextUrl.searchParams.get("propertyId");

    if (all === "true") {
      // Manager-only: return rooms scoped to the authenticated user's property.
      const auth = await requireAuth();
      if (auth.error) return auth.error;
      const { supabase } = auth;
      const myPropertyId = await getPropertyId();
      const { data } = await supabase
        .from("rooms")
        .select("*")
        .eq("property_id", myPropertyId)
        .order("price");
      return NextResponse.json(data || []);
    }

    // Public: booking widget requires explicit propertyId.
    if (!propertyId) {
      return NextResponse.json({ error: "Missing propertyId" }, { status: 400 });
    }

    const rooms =
      checkIn && checkOut
        ? await getAvailableRooms(checkIn, checkOut, propertyId)
        : await getRooms(propertyId);

    return NextResponse.json(rooms);
  } catch (err) {
    console.error("[api/rooms GET]", err);
    return NextResponse.json({ error: "Failed to load rooms" }, { status: 500 });
  }
}
