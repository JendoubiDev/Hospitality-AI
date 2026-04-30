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

  // Get total active rooms for this property
  const { data: rooms } = await supabase
    .from("rooms")
    .select("id")
    .eq("property_id", propertyId)
    .eq("active", true);

  const totalRooms = rooms?.length || 0;
  if (totalRooms === 0) {
    return NextResponse.json({ unavailable: [] });
  }

  // Get all confirmed/checked-in bookings that overlap with our date range
  const { data: bookings } = await supabase
    .from("bookings")
    .select("check_in, check_out, room_id")
    .in("status", ["confirmed", "checked-in"])
    .lte("check_in", endDate)
    .gte("check_out", startDate)
    .in("room_id", rooms!.map((r) => r.id));

  if (!bookings || bookings.length === 0) {
    return NextResponse.json({ unavailable: [] });
  }

  // Also get iCal blocks
  const { data: icalBlocks } = await supabase
    .from("ical_blocks")
    .select("check_in, check_out, room_id")
    .lte("check_in", endDate)
    .gte("check_out", startDate)
    .in("room_id", rooms!.map((r) => r.id));

  // For each date, count how many rooms are occupied
  const unavailable: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split("T")[0];

    // Count rooms booked on this date
    const bookedRoomIds = new Set<string>();

    for (const b of bookings) {
      if (dateStr >= b.check_in && dateStr < b.check_out) {
        bookedRoomIds.add(b.room_id);
      }
    }

    // Count iCal blocks on this date
    if (icalBlocks) {
      for (const block of icalBlocks) {
        if (dateStr >= block.check_in && dateStr < block.check_out) {
          bookedRoomIds.add(block.room_id);
        }
      }
    }

    // If all rooms are occupied, mark date as unavailable
    if (bookedRoomIds.size >= totalRooms) {
      unavailable.push(dateStr);
    }
  }

  return NextResponse.json({
    unavailable,
    totalRooms,
    startDate,
    endDate,
  });
}
