import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { escapePostgrestPattern } from "@/lib/utils/postgrest";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim();
    if (!q || q.length < 2) {
      return NextResponse.json({ bookings: [], guests: [], rooms: [] });
    }

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const propertyId = await getPropertyId();

    const safe = escapePostgrestPattern(q);

    // D-4b: search guests server-side via a bounded, property-scoped join instead
    // of listing EVERY guest_id from bookings and filtering the shared guests
    // table in JS (a full booking scan + giant `.in()` at a few thousand
    // bookings/host). `rooms!inner` + the property filter scope to this property;
    // `guests!inner` + the embedded ilike make the DB do the match and bound the
    // rows. A guest with many bookings yields several rows, so over-fetch a little
    // and dedup down to the top 5. Tenant-safe: the join only reaches guests
    // linked to bookings at this property.
    const [guestMatchRes, roomsRes] = await Promise.all([
      supabase
        .from("bookings")
        .select("guest_id, guests!inner(id, name, email, phone, visits_count), rooms!inner(property_id)")
        .eq("rooms.property_id", propertyId)
        .or(`name.ilike.%${safe}%,email.ilike.%${safe}%`, { referencedTable: "guests" })
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("rooms")
        .select("id, name, type, price, property_id")
        .eq("property_id", propertyId)
        .or(`name.ilike.%${safe}%,type.ilike.%${safe}%`)
        .limit(5),
    ]);

    type SearchGuest = { id: string; name: string; email: string; phone: string; visits_count: number };
    const seenGuest = new Set<string>();
    const guests: SearchGuest[] = [];
    for (const row of (guestMatchRes.data ?? []) as Array<{ guests: SearchGuest | SearchGuest[] | null }>) {
      const g = Array.isArray(row.guests) ? row.guests[0] : row.guests;
      if (!g || seenGuest.has(g.id)) continue;
      seenGuest.add(g.id);
      guests.push({ id: g.id, name: g.name, email: g.email, phone: g.phone, visits_count: g.visits_count });
      if (guests.length >= 5) break;
    }
    const guestIds = guests.map((g) => g.id);

    let bookings: Array<{ id: string; booking_ref: string; guest_name: string; room_name: string; check_in: string; status: string; total: number }> = [];

    if (guestIds.length > 0) {
      const { data } = await supabase
        .from("bookings")
        .select("id, booking_ref, check_in, status, total, guests(name), rooms!inner(name, property_id)")
        .eq("rooms.property_id", propertyId)
        .in("guest_id", guestIds)
        .order("created_at", { ascending: false })
        .limit(5);

      if (data) {
        bookings = data.map((b) => ({
          id: b.id,
          booking_ref: b.booking_ref,
          guest_name: ((b as Record<string, unknown>).guests as { name: string } | null)?.name || "Guest",
          room_name: ((b as Record<string, unknown>).rooms as { name: string } | null)?.name || "Room",
          check_in: b.check_in,
          status: b.status,
          total: b.total,
        }));
      }
    }

    // Search by booking_ref within my property
    const { data: refBookings } = await supabase
      .from("bookings")
      .select("id, booking_ref, check_in, status, total, guests(name), rooms!inner(name, property_id)")
      .eq("rooms.property_id", propertyId)
      .ilike("booking_ref", `%${safe}%`)
      .order("created_at", { ascending: false })
      .limit(5);

    if (refBookings) {
      const existingIds = new Set(bookings.map((b) => b.id));
      for (const b of refBookings) {
        if (!existingIds.has(b.id)) {
          bookings.push({
            id: b.id,
            booking_ref: b.booking_ref,
            guest_name: ((b as Record<string, unknown>).guests as { name: string } | null)?.name || "Guest",
            room_name: ((b as Record<string, unknown>).rooms as { name: string } | null)?.name || "Room",
            check_in: b.check_in,
            status: b.status,
            total: b.total,
          });
        }
      }
    }

    return NextResponse.json({
      bookings: bookings.slice(0, 5),
      guests,
      rooms: roomsRes.data || [],
    });
  } catch (err) {
    console.error("[api/search GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
