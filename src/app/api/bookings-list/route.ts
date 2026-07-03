import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";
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
    const scopedIds = await getScopedPropertyIds(auth.user.id);
    if (scopedIds.length === 0) {
      return NextResponse.json({ data: [], total: 0, page, limit });
    }
    // ?property_id= allows the client to declare intent explicitly, bypassing
    // the cookie race condition that occurs when scope switches and the client
    // re-fetches before the cookie propagates to the next server request.
    const explicitPropertyId = searchParams.get("property_id");
    const targetIds =
      explicitPropertyId && scopedIds.includes(explicitPropertyId)
        ? [explicitPropertyId]
        : scopedIds;
    const admin = createAdminClient();

    // ?archived=true     → only archived (soft-deleted) rows
    // ?archived=false (default) → hide archived rows from the main list
    // ?archived=any      → return both (kept as an escape hatch; not yet used in UI)
    // Anything else (typos like ?archived=yes) is a 400 so a buggy caller
    // doesn't silently get the default and miss rows it expected.
    const rawArchived = searchParams.get("archived");
    let archivedFilter: "only" | "exclude" | "any" = "exclude";
    if (rawArchived !== null) {
      const v = rawArchived.toLowerCase();
      if (v === "true") archivedFilter = "only";
      else if (v === "false") archivedFilter = "exclude";
      else if (v === "any") archivedFilter = "any";
      else return NextResponse.json({ error: "Invalid archived param" }, { status: 400 });
    }

    // D-10 (audit): the calendar needs bookings by DATE WINDOW, not by recency.
    // With ?from=&to= (both YYYY-MM-DD) return every booking that OVERLAPS the
    // window (check_in <= to AND check_out >= from), ordered by check_in and
    // capped — not the 100 most-recently-created (which silently dropped older-
    // created bookings whose stay is in view). Without them, the paginated
    // recency behaviour is unchanged.
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
    if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) {
      return NextResponse.json({ error: "Invalid from/to date" }, { status: 400 });
    }
    const windowed = Boolean(from && to);
    const WINDOW_CAP = 2000;

    let countQuery = admin
      .from("bookings")
      .select("id, rooms!inner(property_id)", { count: "exact", head: true })
      .in("rooms.property_id", targetIds);
    if (archivedFilter === "exclude") countQuery = countQuery.is("archived_at", null);
    else if (archivedFilter === "only") countQuery = countQuery.not("archived_at", "is", null);
    if (windowed) countQuery = countQuery.lte("check_in", to!).gte("check_out", from!);

    const { count, error: countError } = await countQuery;
    if (countError) return NextResponse.json({ error: "Internal server error" }, { status: 500 });

    let dataQuery = admin
      .from("bookings")
      .select("*, rooms!inner(name, emoji, type, property_id, properties(id, name)), guests(name, email, phone)")
      .in("rooms.property_id", targetIds);
    if (archivedFilter === "exclude") dataQuery = dataQuery.is("archived_at", null);
    else if (archivedFilter === "only") dataQuery = dataQuery.not("archived_at", "is", null);
    if (windowed) dataQuery = dataQuery.lte("check_in", to!).gte("check_out", from!);

    const { data, error } = await (windowed
      ? dataQuery.order("check_in", { ascending: true }).limit(WINDOW_CAP)
      : dataQuery.order("created_at", { ascending: false }).range(offset, offset + limit - 1));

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
