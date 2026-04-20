import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { tryGetPropertyId } from "@/lib/supabase/get-property-id";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const propertyId = await tryGetPropertyId();
    // No property yet (user in onboarding) — widget shows zero unread.
    if (!propertyId) return NextResponse.json({ count: 0 });

    const { count, error } = await supabase
      .from("messages")
      .select("*", { count: "exact", head: true })
      .eq("property_id", propertyId)
      .eq("direction", "inbound")
      .eq("read", false);

    if (error) {
      // Fallback: count inbound messages from last 24h if 'read' column doesn't exist
      const since = new Date(Date.now() - 86400000).toISOString();
      const { count: fallbackCount } = await supabase
        .from("messages")
        .select("*", { count: "exact", head: true })
        .eq("property_id", propertyId)
        .eq("direction", "inbound")
        .gte("sent_at", since);

      return NextResponse.json({ count: fallbackCount ?? 0 });
    }

    return NextResponse.json({ count: count ?? 0 });
  } catch (err) {
    console.error("[api/messages/unread GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
