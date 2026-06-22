import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse } from "@/lib/api-error";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireOwner: true }); // C-2: collaborators blocked from guest PII
    if (auth.error) return auth.error;

    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10))
    );
    const offset = (page - 1) * limit;

    // Multi-property aware: a guest belongs to the manager if they have at
    // least one booking at any property the manager owns. Aggregate across
    // every owned property by default, narrow via ?property_id= when set.
    // Admin client because rooms/bookings RLS is single-property scoped via
    // get_my_property_ids() and would otherwise drop the second property.
    const scopedIds = await getScopedPropertyIds(auth.user.id);
    if (scopedIds.length === 0) {
      return NextResponse.json({ data: [], total: 0, page, limit });
    }
    const explicitPropertyId = searchParams.get("property_id");
    const targetIds =
      explicitPropertyId && scopedIds.includes(explicitPropertyId)
        ? [explicitPropertyId]
        : scopedIds;
    const admin = createAdminClient();

    // Map guest -> property names they've stayed at, so the UI can show a
    // small badge ("Stayed at: Villa Gioia, Villa Test"). Computed from the
    // same bookings query that resolves which guests we should return.
    const { data: bookingGuests, error: bgError } = await admin
      .from("bookings")
      .select("guest_id, rooms!inner(property_id, properties(id, name))")
      .in("rooms.property_id", targetIds)
      .not("guest_id", "is", null);

    if (bgError) return dbErrorResponse(bgError, "GET /api/guests bookings");

    const guestPropertyNames = new Map<string, Set<string>>();
    // Track the first property ID seen per guest (used by the UI for
    // color-coded PropertyBadge when scope === "all").
    const guestPrimaryPropertyId = new Map<string, string>();
    type BookingGuestRow = {
      guest_id: string;
      rooms:
        | { property_id: string; properties: { id: string; name: string } | { id: string; name: string }[] | null }
        | { property_id: string; properties: { id: string; name: string } | { id: string; name: string }[] | null }[]
        | null;
    };
    for (const row of (bookingGuests ?? []) as unknown as BookingGuestRow[]) {
      // Supabase types nested joins as either object-or-array depending on
      // cardinality. Flatten both shapes.
      const roomsList = Array.isArray(row.rooms) ? row.rooms : row.rooms ? [row.rooms] : [];
      for (const r of roomsList) {
        const props = r?.properties;
        const propsArr = Array.isArray(props) ? props : props ? [props] : [];
        for (const p of propsArr) {
          if (!p?.name) continue;
          if (!guestPropertyNames.has(row.guest_id)) {
            guestPropertyNames.set(row.guest_id, new Set());
          }
          guestPropertyNames.get(row.guest_id)!.add(p.name);
          // Record the first property ID encountered as the primary.
          if (!guestPrimaryPropertyId.has(row.guest_id)) {
            guestPrimaryPropertyId.set(row.guest_id, r.property_id);
          }
        }
      }
    }
    const guestIds = Array.from(guestPropertyNames.keys());

    if (guestIds.length === 0) {
      return NextResponse.json({ data: [], total: 0, page, limit });
    }

    const { count, error: countError } = await admin
      .from("guests")
      .select("id", { count: "exact", head: true })
      .in("id", guestIds);

    if (countError) return dbErrorResponse(countError, "GET /api/guests count");

    const { data, error } = await admin
      .from("guests")
      .select("*")
      .in("id", guestIds)
      .order("last_stay", { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1);

    if (error) return dbErrorResponse(error, "GET /api/guests");

    const enriched = (data ?? []).map((g) => ({
      ...g,
      property_names: Array.from(guestPropertyNames.get((g as { id: string }).id) ?? []),
      primary_property_id: guestPrimaryPropertyId.get((g as { id: string }).id) ?? null,
    }));

    return NextResponse.json({
      data: enriched,
      total: count ?? 0,
      page,
      limit,
    });
  } catch (err) {
    console.error("[api/guests GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
