import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { dbErrorResponse } from "@/lib/api-error";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    // H-08: Parse pagination params with sensible defaults and a hard cap.
    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10))
    );
    const offset = (page - 1) * limit;

    // H-08: Scope guests to those who have a booking at this manager's property.
    // The join path is: guests <- bookings -> rooms -> properties (by property_id).
    const propertyId = await getPropertyId();

    // Fetch the guest IDs that belong to this property via bookings
    const { data: bookingGuests, error: bgError } = await supabase
      .from("bookings")
      .select("guest_id, rooms!inner(property_id)")
      .eq("rooms.property_id", propertyId)
      .not("guest_id", "is", null);

    if (bgError) return dbErrorResponse(bgError, "GET /api/guests bookings");

    const guestIds = [
      ...new Set((bookingGuests ?? []).map((b) => (b as { guest_id: string }).guest_id)),
    ];

    if (guestIds.length === 0) {
      return NextResponse.json({ data: [], total: 0, page, limit });
    }

    // Count total
    const { count, error: countError } = await supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .in("id", guestIds);

    if (countError) return dbErrorResponse(countError, "GET /api/guests count");

    const { data, error } = await supabase
      .from("guests")
      .select("*")
      .in("id", guestIds)
      .order("last_stay", { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1);

    if (error) return dbErrorResponse(error, "GET /api/guests");

    return NextResponse.json({
      data: data ?? [],
      total: count ?? 0,
      page,
      limit,
    });
  } catch (err) {
    console.error("[api/guests GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
