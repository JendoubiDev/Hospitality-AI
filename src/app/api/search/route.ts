import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim();
    if (!q || q.length < 2) {
      return NextResponse.json({ bookings: [], guests: [], rooms: [] });
    }

    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    // Search guests first, then find their bookings
    const [guestsRes, roomsRes] = await Promise.all([
      supabase
        .from("guests")
        .select("id, name, email, phone, visits_count")
        .or(`name.ilike.%${q}%,email.ilike.%${q}%`)
        .order("last_stay", { ascending: false, nullsFirst: false })
        .limit(5),
      supabase
        .from("rooms")
        .select("id, name, type, price")
        .or(`name.ilike.%${q}%,type.ilike.%${q}%`)
        .limit(5),
    ]);

    const guests = guestsRes.data || [];
    const guestIds = guests.map((g) => g.id);

    // Search bookings by ref OR by guest IDs found above
    let bookings: Array<{ id: string; booking_ref: string; guest_name: string; room_name: string; check_in: string; status: string; total: number }> = [];

    if (guestIds.length > 0) {
      const { data } = await supabase
        .from("bookings")
        .select("id, booking_ref, check_in, status, total, guests(name), rooms(name)")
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

    // Also search by booking_ref directly
    const { data: refBookings } = await supabase
      .from("bookings")
      .select("id, booking_ref, check_in, status, total, guests(name), rooms(name)")
      .ilike("booking_ref", `%${q}%`)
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
