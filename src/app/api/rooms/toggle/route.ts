import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function POST(request: NextRequest) {
  const { id, active } = await request.json();

  if (!id || typeof active !== "boolean") {
    return NextResponse.json({ error: "Missing id or active" }, { status: 400 });
  }

  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const { error } = await supabase.from("rooms").update({ active }).eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
