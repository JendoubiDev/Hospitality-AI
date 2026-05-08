import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { generateGuideToken } from "@/lib/guide-token";

/**
 * Mint a preview link to the guest digital guide for the host's most
 * recent booking. Lets hosts see what guests see from
 * /manager/settings/property without juggling tokens or reaching for a
 * real guest's email link.
 *
 * Returns 404 if the host has no bookings yet — the UI then disables
 * the Preview button with a hint to create a booking first.
 */
export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const propertyIds = await getOwnedPropertyIds(auth.user.id);
  if (propertyIds.length === 0) {
    return NextResponse.json({ error: "No property" }, { status: 404 });
  }

  const admin = createAdminClient();

  // Pick the most recent booking across any of the host's properties.
  // We join through rooms to filter — bookings table doesn't carry
  // property_id directly. Limit 1 keeps it fast.
  const { data: roomRows } = await admin
    .from("rooms")
    .select("id")
    .in("property_id", propertyIds);
  const roomIds = (roomRows ?? []).map((r) => r.id as string);
  if (roomIds.length === 0) {
    return NextResponse.json({ error: "No rooms" }, { status: 404 });
  }

  const { data: booking } = await admin
    .from("bookings")
    .select("id")
    .in("room_id", roomIds)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!booking?.id) {
    return NextResponse.json({ error: "No bookings" }, { status: 404 });
  }

  let token: string;
  try {
    token = generateGuideToken(booking.id);
  } catch (err) {
    console.error("[guide-preview] token generation failed:", err);
    return NextResponse.json({ error: "Token generation failed" }, { status: 500 });
  }

  return NextResponse.json({
    url: `/guide/${booking.id}?token=${encodeURIComponent(token)}`,
  });
}
