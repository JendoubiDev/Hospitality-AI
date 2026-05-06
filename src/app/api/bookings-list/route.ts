import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse } from "@/lib/api-error";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10))
    );
    const offset = (page - 1) * limit;

    // Multi-property aware: aggregate across every property the user owns,
    // optionally narrowed via ?property_id= when the host engages the filter
    // dropdown. Same pattern as /api/rooms?all=true — admin client because
    // the rooms RLS policy is single-property scoped through
    // get_my_property_ids() and would drop the second property's rows.
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ data: [], total: 0, page, limit });
    }
    const filterId = searchParams.get("property_id");
    if (filterId && !ownedIds.includes(filterId)) {
      return NextResponse.json({ data: [], total: 0, page, limit });
    }
    const targetIds = filterId && ownedIds.includes(filterId) ? [filterId] : ownedIds;
    const admin = createAdminClient();

    const { count, error: countError } = await admin
      .from("bookings")
      .select("id, rooms!inner(property_id)", { count: "exact", head: true })
      .in("rooms.property_id", targetIds);

    if (countError) return NextResponse.json({ error: countError.message }, { status: 500 });

    const { data, error } = await admin
      .from("bookings")
      .select("*, rooms!inner(name, emoji, type, property_id, properties(id, name)), guests(name, email, phone)")
      .in("rooms.property_id", targetIds)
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
