import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ bookings: [], guests: [], rooms: [] });
  }

  const supabase = createAdminClient();
  const pattern = `%${q}%`;

  const [bookingsRes, guestsRes, roomsRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, booking_ref, check_in, check_out, status, total, guests(name), rooms(name)")
      .or(`booking_ref.ilike.${pattern}`)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("guests")
      .select("id, name, email, phone, visits_count")
      .or(`name.ilike.${pattern},email.ilike.${pattern}`)
      .order("last_stay", { ascending: false, nullsFirst: false })
      .limit(5),
    supabase
      .from("rooms")
      .select("id, name, type, price")
      .or(`name.ilike.${pattern},type.ilike.${pattern}`)
      .limit(5),
  ]);

  return NextResponse.json({
    bookings: (bookingsRes.data || []).map((b) => ({
      id: b.id,
      booking_ref: b.booking_ref,
      guest_name: ((b as Record<string, unknown>).guests as { name: string } | null)?.name || "Guest",
      room_name: ((b as Record<string, unknown>).rooms as { name: string } | null)?.name || "Room",
      check_in: b.check_in,
      status: b.status,
      total: b.total,
    })),
    guests: guestsRes.data || [],
    rooms: roomsRes.data || [],
  });
}
