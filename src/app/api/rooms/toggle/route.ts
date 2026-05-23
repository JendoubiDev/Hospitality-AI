import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { roomToggleSchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";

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
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { error } = await supabase.from("rooms").update({ active: parsed.data.active }).eq("id", parsed.data.id).in("property_id", ownedIds);

    if (error) return dbErrorResponse(error, "rooms/toggle");
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/rooms/toggle POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
