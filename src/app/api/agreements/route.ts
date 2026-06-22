import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

// Returns the booking's actual property_id when it belongs to one of the
// caller's owned properties; null otherwise. Using .in() instead of a
// single-property equality check so multi-property hosts (Andrea: 3 props,
// Giuseppe: 2 props) don't get 404 when accessing a booking on a sibling
// property. See #228.
async function resolveBookingProperty(bookingId: string, ownedIds: string[]): Promise<string | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id)")
    .eq("id", bookingId)
    .in("rooms.property_id", ownedIds)
    .maybeSingle();
  if (!data) return null;
  const room = data.rooms as { property_id: string } | { property_id: string }[] | null;
  return (Array.isArray(room) ? room[0]?.property_id : room?.property_id) ?? null;
}

// GET — fetch agreement for a booking (manager only, scoped to owned properties)
export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { user } = auth;

  const ownedIds = await getOwnedPropertyIds(user.id);
  const propertyId = await resolveBookingProperty(bookingId, ownedIds);
  if (!propertyId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("rental_agreements")
    .select("*")
    .eq("booking_id", bookingId)
    .eq("property_id", propertyId)
    .single();

  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(data);
}

