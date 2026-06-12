import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";

function escapePostgrestPattern(s: string): string {
  // Escape ILIKE wildcards (%, _) and PostgREST .or() delimiters (comma, parens)
  // so user input can't break out of the value position and inject extra conditions.
  // Commas and parens are stripped — PostgREST uses them to split conditions.
  return s
    .replace(/[%_\\]/g, "\\$&")      // ILIKE wildcard escaping
    .replace(/[(),]/g, "");           // strip PostgREST or-syntax delimiters
}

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

    // Step 1: collect guest_ids that belong to my properties via RLS-scoped bookings.
    // This lets us search the otherwise-shared `guests` table without leaking tenants.
    const { data: myBookingGuests } = await supabase
      .from("bookings")
      .select("guest_id")
      .not("guest_id", "is", null);
    const myGuestIds = Array.from(
      new Set((myBookingGuests || []).map((b) => b.guest_id).filter(Boolean))
    ) as string[];

    // Step 2: search guests (scoped) and rooms (RLS handles the property filter).
    const [guestsRes, roomsRes] = await Promise.all([
      myGuestIds.length > 0
        ? supabase
            .from("guests")
            .select("id, name, email, phone, visits_count")
            .in("id", myGuestIds)
            .or(`name.ilike.%${safe}%,email.ilike.%${safe}%`)
            .order("last_stay", { ascending: false, nullsFirst: false })
            .limit(5)
        : Promise.resolve({ data: [] as Array<{ id: string; name: string; email: string; phone: string; visits_count: number }> }),
      supabase
        .from("rooms")
        .select("id, name, type, price")
        .eq("property_id", propertyId)
        .or(`name.ilike.%${safe}%,type.ilike.%${safe}%`)
        .limit(5),
    ]);

    const guests = guestsRes.data || [];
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
