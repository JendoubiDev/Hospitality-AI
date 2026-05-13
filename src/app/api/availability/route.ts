import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  if (!propertyId) {
    return NextResponse.json({ error: "propertyId is required" }, { status: 400 });
  }
  const month = request.nextUrl.searchParams.get("month"); // YYYY-MM format

  // FINDING-04: validate month param to prevent NaN date injection
  if (month && !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "Invalid month format. Use YYYY-MM." }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Calculate date range (current month + next 2 months if no month specified)
  let startDate: string;
  let endDate: string;

  if (month) {
    startDate = `${month}-01`;
    const [y, m] = month.split("-").map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    endDate = `${month}-${String(lastDay).padStart(2, "0")}`;
  } else {
    const now = new Date();
    startDate = now.toISOString().split("T")[0];
    const future = new Date(now);
    future.setMonth(future.getMonth() + 3);
    endDate = future.toISOString().split("T")[0];
  }

  // Get active rooms for this property — pull base `price` so we can
  // surface the lowest per-night quote directly on the calendar
  // (Airbnb/Booking-style). Weekend pricing is intentionally NOT applied
  // here: the column was added in a later migration that hasn't reached
  // staging yet, and the per-day badge is meant as a "from" indicator
  // anyway. Final per-night totals (with weekend rates, party surcharges)
  // are computed in DateStep / RoomStep via calculateRoomTotal.
  const { data: rooms } = await supabase
    .from("rooms")
    .select("id, price")
    .eq("property_id", propertyId)
    .eq("active", true);

  const totalRooms = rooms?.length || 0;
  if (totalRooms === 0) {
    return NextResponse.json({ unavailable: [], days: [] });
  }

  const roomIds = rooms!.map((r) => r.id);

  // Get all confirmed/checked-in bookings that overlap with our date range
  const { data: bookings } = await supabase
    .from("bookings")
    .select("check_in, check_out, room_id")
    .in("status", ["confirmed", "checked-in"])
    .lte("check_in", endDate)
    .gte("check_out", startDate)
    .in("room_id", roomIds);

  // Also get iCal blocks
  const { data: icalBlocks } = await supabase
    .from("ical_blocks")
    .select("check_in, check_out, room_id")
    .lte("check_in", endDate)
    .gte("check_out", startDate)
    .in("room_id", roomIds);

  const unavailable: string[] = [];
  const days: Array<{ date: string; available: boolean; lowestPrice: number | null }> = [];

  // Iterate by parsing the ISO components instead of using local Date math
  // so the loop is unaffected by the server's timezone (Vercel runs UTC).
  const [sY, sM, sD] = startDate.split("-").map(Number);
  const [eY, eM, eD] = endDate.split("-").map(Number);
  const startMs = Date.UTC(sY, sM - 1, sD);
  const endMs = Date.UTC(eY, eM - 1, eD);

  for (let ms = startMs; ms <= endMs; ms += 86_400_000) {
    const d = new Date(ms);
    const dateStr = d.toISOString().split("T")[0];

    // Count rooms booked on this date
    const bookedRoomIds = new Set<string>();
    if (bookings) {
      for (const b of bookings) {
        if (dateStr >= b.check_in && dateStr < b.check_out) {
          bookedRoomIds.add(b.room_id);
        }
      }
    }
    if (icalBlocks) {
      for (const block of icalBlocks) {
        if (dateStr >= block.check_in && dateStr < block.check_out) {
          bookedRoomIds.add(block.room_id);
        }
      }
    }

    const allBooked = bookedRoomIds.size >= totalRooms;
    if (allBooked) unavailable.push(dateStr);

    // Lowest per-night base price across rooms still available that night.
    let lowestPrice: number | null = null;
    if (!allBooked) {
      for (const room of rooms!) {
        if (bookedRoomIds.has(room.id)) continue;
        const nightly = Number(room.price);
        if (lowestPrice == null || nightly < lowestPrice) lowestPrice = nightly;
      }
    }

    days.push({ date: dateStr, available: !allBooked, lowestPrice });
  }

  // Short cache (10s + 30s SWR) — availability changes the moment a booking
  // lands, so we keep this much tighter than the static-ish endpoints
  // (extras / property/public / cancellation-policy at 60+300). Wider window
  // here would let two guests see the same room as "free" for 30s after the
  // first one books it, then fail at submit_booking with an overlap error.
  return NextResponse.json(
    { unavailable, days, totalRooms, startDate, endDate },
    { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30" } },
  );
}
