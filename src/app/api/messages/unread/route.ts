import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    // Aggregate across every property the host owns. The sidebar badge is
    // a property-wide indicator — using tryGetPropertyId() (the single
    // cookie-active property) under-counted for multi-property hosts and
    // missed unread messages on their other properties.
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) return NextResponse.json({ count: 0 });

    const admin = createAdminClient();
    const { count, error } = await admin
      .from("messages")
      .select("*", { count: "exact", head: true })
      .in("property_id", ownedIds)
      .eq("sender", "guest")
      .eq("read", false);

    if (error) {
      // Fallback: count recent guest messages if 'read' column doesn't exist.
      const since = new Date(Date.now() - 86400000).toISOString();
      const { count: fallbackCount } = await admin
        .from("messages")
        .select("*", { count: "exact", head: true })
        .in("property_id", ownedIds)
        .eq("sender", "guest")
        .gte("created_at", since);

      return NextResponse.json({ count: fallbackCount ?? 0 });
    }

    return NextResponse.json({ count: count ?? 0 });
  } catch (err) {
    console.error("[api/messages/unread GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
