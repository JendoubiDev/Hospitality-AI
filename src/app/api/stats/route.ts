import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

const WEEK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getWeekBounds(offset = 0) {
  const now = new Date();
  now.setDate(now.getDate() + offset * 7);
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { monday, sunday };
}

function getMonthBounds(offset = 0) {
  const now = new Date();
  const month = now.getMonth() + offset;
  const year = now.getFullYear();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  return { first, last, daysInMonth: last.getDate() };
}

function fmt(d: Date) { return d.toISOString().split("T")[0]; }

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const period = request.nextUrl.searchParams.get("period") || "week";

    // H-15: Add a date lower-bound to prevent full table scans.
    // We need data from the start of last month (for month-over-month comparisons)
    // through to future bookings. Use 2 months back as a safe floor.
    const periodStart = new Date();
    periodStart.setMonth(periodStart.getMonth() - 2);
    periodStart.setDate(1);
    periodStart.setHours(0, 0, 0, 0);

    const { data: bookings, error } = await supabase
      .from("bookings")
      .select("id, total, channel, check_in, check_out, room_id, status, created_at, rooms(name)")
      .neq("status", "cancelled")
      .gte("check_in", periodStart.toISOString().split("T")[0]);

    if (error) throw error;

    const rows = (bookings ?? []) as unknown as Array<{
      id: string; total: number; channel: string; check_in: string;
      check_out: string; room_id: string; status: string; created_at: string;
      rooms: { name: string } | null;
    }>;

    // --- Current week revenue ---
    const { monday, sunday } = getWeekBounds(0);
    const weekRevenue = Array(7).fill(0) as number[];
    let thisWeekTotal = 0;

    for (const b of rows) {
      const checkIn = new Date(b.check_in);
      if (checkIn >= monday && checkIn <= sunday) {
        const dayIndex = checkIn.getDay() === 0 ? 6 : checkIn.getDay() - 1;
        weekRevenue[dayIndex] += b.total ?? 0;
        thisWeekTotal += b.total ?? 0;
      }
    }

    // --- Last week revenue (for comparison) ---
    const { monday: lastMonday, sunday: lastSunday } = getWeekBounds(-1);
    let lastWeekTotal = 0;
    for (const b of rows) {
      const checkIn = new Date(b.check_in);
      if (checkIn >= lastMonday && checkIn <= lastSunday) {
        lastWeekTotal += b.total ?? 0;
      }
    }

    const revenueChange = lastWeekTotal > 0
      ? Math.round(((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100)
      : thisWeekTotal > 0 ? 100 : 0;

    // --- Total revenue ---
    const totalRevenue = rows.reduce((sum, b) => sum + (b.total ?? 0), 0);

    // --- Occupancy (this month) ---
    const { first, last, daysInMonth } = getMonthBounds(0);
    const { first: lastFirst, last: lastLast, daysInMonth: lastDaysInMonth } = getMonthBounds(-1);

    const { count: roomCount } = await supabase
      .from("rooms")
      .select("id", { count: "exact", head: true })
      .eq("active", true);

    const totalRooms = roomCount ?? 0;

    function calcOccupancy(bookingRows: typeof rows, periodFirst: Date, periodLast: Date, periodDays: number) {
      if (totalRooms === 0) return 0;
      let bookedNights = 0;
      for (const b of bookingRows) {
        const checkIn = new Date(b.check_in);
        const checkOut = new Date(b.check_out);
        const start = checkIn < periodFirst ? periodFirst : checkIn;
        const end = checkOut > periodLast ? periodLast : checkOut;
        if (end > start) bookedNights += Math.round((end.getTime() - start.getTime()) / 86400000);
      }
      return Math.round((bookedNights / (totalRooms * periodDays)) * 100);
    }

    const occupancy = calcOccupancy(rows, first, last, daysInMonth);
    const lastOccupancy = calcOccupancy(rows, lastFirst, lastLast, lastDaysInMonth);
    const occupancyChange = lastOccupancy > 0
      ? occupancy - lastOccupancy
      : occupancy > 0 ? occupancy : 0;

    // --- ADR (Average Daily Rate) ---
    const totalNights = rows.reduce((sum, b) => {
      const nights = Math.round((new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000);
      return sum + Math.max(nights, 1);
    }, 0);
    const adr = totalNights > 0 ? Math.round(totalRevenue / totalNights) : 0;

    // --- Average stay duration ---
    const avgStay = rows.length > 0
      ? +(totalNights / rows.length).toFixed(1)
      : 0;

    // --- Cancellation rate ---
    const { count: cancelledCount } = await supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "cancelled");

    const totalBookingsAll = rows.length + (cancelledCount ?? 0);
    const cancellationRate = totalBookingsAll > 0
      ? Math.round(((cancelledCount ?? 0) / totalBookingsAll) * 100)
      : 0;

    // --- Channels ---
    const channelMap = new Map<string, { revenue: number; count: number }>();
    for (const b of rows) {
      const ch = b.channel ?? "direct";
      const existing = channelMap.get(ch) ?? { revenue: 0, count: 0 };
      channelMap.set(ch, { revenue: existing.revenue + (b.total ?? 0), count: existing.count + 1 });
    }
    const channels = Array.from(channelMap.entries())
      .map(([name, { revenue }]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        revenue,
        pct: totalRevenue > 0 ? Math.round((revenue / totalRevenue) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    // --- Top Rooms ---
    const roomMap = new Map<string, { name: string; revenue: number; bookings: number; id: string }>();
    for (const b of rows) {
      const roomName = b.rooms?.name ?? b.room_id;
      const existing = roomMap.get(b.room_id) ?? { name: roomName, revenue: 0, bookings: 0, id: b.room_id };
      roomMap.set(b.room_id, { ...existing, revenue: existing.revenue + (b.total ?? 0), bookings: existing.bookings + 1 });
    }
    const topRooms = Array.from(roomMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return NextResponse.json({
      weekRevenue,
      weekLabels: WEEK_LABELS,
      thisWeekTotal,
      lastWeekTotal,
      revenueChange,
      totalRevenue,
      occupancy,
      occupancyChange,
      adr,
      avgStay,
      cancellationRate,
      totalBookings: rows.length,
      channels,
      topRooms,
    });
  } catch (err) {
    console.error("[/api/stats]", err);
    return NextResponse.json({ error: "Failed to load stats" }, { status: 500 });
  }
}
