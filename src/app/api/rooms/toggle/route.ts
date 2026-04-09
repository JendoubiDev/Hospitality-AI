import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const { id, active } = await request.json();

  if (!id || typeof active !== "boolean") {
    return NextResponse.json({ error: "Missing id or active" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase.from("rooms").update({ active }).eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
