import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const propertyId = await getPropertyId();

  // Scope blocks via the parent room's property
  const { data, error } = await supabase
    .from("ical_blocks")
    .select("id, room_id, summary, check_in, check_out, channel, rooms!inner(property_id)")
    .eq("rooms.property_id", propertyId)
    .order("check_in");

  if (error) return NextResponse.json([], { status: 500 });
  return NextResponse.json(
    (data || []).map((b) => ({
      id: b.id,
      room_id: b.room_id,
      summary: b.summary,
      check_in: b.check_in,
      check_out: b.check_out,
      channel: b.channel,
    }))
  );
}
