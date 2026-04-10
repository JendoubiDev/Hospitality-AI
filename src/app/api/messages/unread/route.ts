import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const { count, error } = await supabase
    .from("messages")
    .select("*", { count: "exact", head: true })
    .eq("direction", "inbound")
    .eq("read", false);

  if (error) {
    // Fallback: count inbound messages from last 24h if 'read' column doesn't exist
    const since = new Date(Date.now() - 86400000).toISOString();
    const { count: fallbackCount } = await supabase
      .from("messages")
      .select("*", { count: "exact", head: true })
      .eq("direction", "inbound")
      .gte("sent_at", since);

    return NextResponse.json({ count: fallbackCount ?? 0 });
  }

  return NextResponse.json({ count: count ?? 0 });
}
