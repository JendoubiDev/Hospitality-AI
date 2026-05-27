import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  // Multi-property safe: scope blocks via the parent room's property, but
  // accept ANY property the user owns or collaborates on (was using
  // getPropertyId() singular — blocks on non-active properties were hidden).
  const ownedIds = await getOwnedPropertyIds(auth.user.id);
  if (ownedIds.length === 0) return NextResponse.json([]);

  // Use admin client to bypass RLS — ownership is enforced by the
  // rooms.property_id IN (ownedIds) filter, same pattern as /api/bookings-list.
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("ical_blocks")
    .select("id, room_id, summary, check_in, check_out, channel, rooms!inner(property_id)")
    .in("rooms.property_id", ownedIds)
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
