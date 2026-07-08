import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { resolveScopedPropertyIds } from "@/lib/supabase/get-property-id";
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
    // E-5: single enforced wrapper validates ?property_id against the
    // caller's scope — see src/lib/supabase/get-property-id.ts.
    const targetIds = await resolveScopedPropertyIds(auth.user.id, searchParams.get("property_id"));
    if (targetIds.length === 0) {
      return NextResponse.json({ data: [], total: 0, page, limit });
    }
    const admin = createAdminClient();

    // D-4: resolve the page of guests + their property-name badges + the total
    // in a single server-side round trip. The RPC does the
    // bookings→rooms→properties join, per-guest aggregation, ordering and
    // pagination — replacing loading EVERY booking into JS and then paginating
    // guests with a giant `.in("id", [...thousands...])` list (seconds at a few
    // thousand bookings/host). Returns {total, data} as jsonb; each data row is a
    // guest flattened with property_names + primary_property_id.
    const { data: result, error } = await admin.rpc("get_manager_guests", {
      p_property_ids: targetIds,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) return dbErrorResponse(error, "GET /api/guests");

    const payload = (result ?? { total: 0, data: [] }) as {
      total: number;
      data: Array<Record<string, unknown>>;
    };
    const enriched = (payload.data ?? []).map((g) => ({
      ...g,
      property_names: (g.property_names as string[] | null) ?? [],
      primary_property_id: (g.primary_property_id as string | null) ?? null,
    }));

    return NextResponse.json({
      data: enriched,
      total: payload.total ?? 0,
      page,
      limit,
    });
  } catch (err) {
    console.error("[api/guests GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
