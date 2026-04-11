import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { roomToggleSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = roomToggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const { error } = await supabase.from("rooms").update({ active: parsed.data.active }).eq("id", parsed.data.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/rooms/toggle POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
