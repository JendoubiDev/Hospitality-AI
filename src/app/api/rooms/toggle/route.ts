import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";

export async function POST(request: NextRequest) {
  const { id, active } = await request.json();

  if (!id || typeof active !== "boolean") {
    return NextResponse.json({ error: "Missing id or active" }, { status: 400 });
  }

  const supabase = await createApiClient();
  const { error } = await supabase.from("rooms").update({ active }).eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
