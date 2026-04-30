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

    // H-08: Scope to the authenticated manager's property via rooms join.
    const propertyId = await getPropertyId();

    // Count total matching rows for pagination metadata
    const { count, error: countError } = await supabase
      .from("bookings")
      .select("id, rooms!inner(property_id)", { count: "exact", head: true })
      .eq("rooms.property_id", propertyId);

    if (countError) return NextResponse.json({ error: countError.message }, { status: 500 });

    const { data, error } = await supabase
      .from("bookings")
      .select("*, rooms!inner(name, emoji, type, property_id), guests(name, email, phone)")
      .eq("rooms.property_id", propertyId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) return dbErrorResponse(error, "bookings-list");

    return NextResponse.json({
      data: data ?? [],
      total: count ?? 0,
      page,
      limit,
    });
  } catch (err) {
    console.error("[api/bookings-list GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
