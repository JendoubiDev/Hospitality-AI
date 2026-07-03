import { NextRequest, NextResponse } from "next/server";
import { getRooms, getAvailableRooms } from "@/lib/data/rooms";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  try {
    const checkIn = request.nextUrl.searchParams.get("checkIn");
    const checkOut = request.nextUrl.searchParams.get("checkOut");
    const all = request.nextUrl.searchParams.get("all");
    const propertyId = request.nextUrl.searchParams.get("propertyId");

    if (all === "true") {
      // Manager dashboard: aggregate rooms across every property the user
      // owns. The host's mental model is "see everything, then filter" —
      // not "switch property to see its rooms" — so the cookie-based
      // active-property scope no longer drives this list. Optional
      // ?property_id= narrows to a single property when the host engages
      // the filter dropdown.
      const auth = await requireAuth();
      if (auth.error) return auth.error;
      const scopedIds = await getScopedPropertyIds(auth.user.id);
      if (scopedIds.length === 0) return NextResponse.json([]);

      const filterId = request.nextUrl.searchParams.get("property_id");
      if (filterId && !scopedIds.includes(filterId)) {
        return NextResponse.json([]);
      }
      const targetIds = filterId && scopedIds.includes(filterId) ? [filterId] : scopedIds;

      // Use the admin client + an explicit owner check via getOwnedPropertyIds
      // because RLS on rooms is currently scoped to a single property via
      // get_my_property_ids() and would filter out the second property's
      // rooms even though the user owns both.
      const admin = createAdminClient();
      const { data } = await admin
        .from("rooms")
        .select("*, properties(id, name)")
        .in("property_id", targetIds)
        .order("price");
      return NextResponse.json(data || []);
    }

    // Public: booking widget requires explicit propertyId.
    if (!propertyId) {
      return NextResponse.json({ error: "Missing propertyId" }, { status: 400 });
    }

    // D-8 (audit): the no-dates catalog (getRooms) is public and changes rarely
    // → CDN-cache it like the sibling widget routes (extras/property-public).
    // The availability branch (getAvailableRooms) must NOT be cached — it shifts
    // with every booking — so it stays uncached (/api/availability owns that,
    // with its own short cache).
    if (checkIn && checkOut) {
      const rooms = await getAvailableRooms(checkIn, checkOut, propertyId);
      return NextResponse.json(rooms);
    }

    const rooms = await getRooms(propertyId);
    return NextResponse.json(rooms, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (err) {
    console.error("[api/rooms GET]", err);
    return NextResponse.json({ error: "Failed to load rooms" }, { status: 500 });
  }
}
