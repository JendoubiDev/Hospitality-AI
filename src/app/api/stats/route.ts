import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

function getMonthBounds(offset = 0) {
  const now = new Date();
  const month = now.getMonth() + offset;
  const year = now.getFullYear();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  return { first, last, daysInMonth: last.getDate() };
}

/** Get period bounds: last N days and the N days before that for comparison */
function getPeriodBounds(days: number) {
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  const start = new Date(now);
  start.setDate(now.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);
  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  prevEnd.setHours(23, 59, 59, 999);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevEnd.getDate() - days + 1);
  prevStart.setHours(0, 0, 0, 0);
  return { start, end: now, prevStart, prevEnd };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    // Multi-property aware: aggregate every metric across every property the
    // host owns. Optional ?property_id= narrows the rollup to a single
    // property when the host engages the filter on the stats page. Admin
    // client because rooms/bookings RLS is single-property scoped.
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({
        dailyRevenue: [], dailyLabels: [], sparkRevenue: [],
        periodTotal: 0, prevPeriodTotal: 0, revenueChange: 0,
        totalRevenue: 0, occupancy: 0, occupancyChange: 0,
        adr: 0, avgStay: 0, cancellationRate: 0, totalBookings: 0,
        channels: [], topRooms: [],
      });
    }
    const filterId = request.nextUrl.searchParams.get("property_id");
    if (filterId && !ownedIds.includes(filterId)) {
      return NextResponse.json({
        dailyRevenue: [], dailyLabels: [], sparkRevenue: [],
        periodTotal: 0, prevPeriodTotal: 0, revenueChange: 0,
        totalRevenue: 0, occupancy: 0, occupancyChange: 0,
        adr: 0, avgStay: 0, cancellationRate: 0, totalBookings: 0,
        channels: [], topRooms: [],
      });
    }
    const targetIds = filterId && ownedIds.includes(filterId) ? [filterId] : ownedIds;
    const supabase = createAdminClient();
    const periodParam = request.nextUrl.searchParams.get("period") || "7";
    const periodDays = parseInt(periodParam, 10) || 7;

    // H-15: Add a date lower-bound to prevent full table scans.
    const dateFloor = new Date();
    dateFloor.setMonth(dateFloor.getMonth() - 2);
    dateFloor.setDate(1);
    dateFloor.setHours(0, 0, 0, 0);

    const { data: bookings, error } = await supabase
      .from("bookings")
      .select("id, total, channel, check_in, check_out, room_id, status, created_at, rooms!inner(name, property_id)")
      .in("rooms.property_id", targetIds)
      .neq("status", "cancelled")
      .gte("check_in", dateFloor.toISOString().split("T")[0]);

    if (error) throw error;

    const rows = (bookings ?? []) as unknown as Array<{
      id: string; total: number; channel: string; check_in: string;
      check_out: string; room_id: string; status: string; created_at: string;
      rooms: { name: string } | null;
    }>;

    // --- Period-based revenue ---
    const { start: calcStart, end: periodEnd, prevStart, prevEnd } = getPeriodBounds(periodDays);

    let periodTotal = 0;
    let prevPeriodTotal = 0;

    for (const b of rows) {
      const checkIn = new Date(b.check_in);
      if (checkIn >= calcStart && checkIn <= periodEnd) periodTotal += b.total ?? 0;
      if (checkIn >= prevStart && checkIn <= prevEnd) prevPeriodTotal += b.total ?? 0;
    }

    const revenueChange = prevPeriodTotal > 0
      ? Math.round(((periodTotal - prevPeriodTotal) / prevPeriodTotal) * 100)
      : periodTotal > 0 ? 100 : 0;

    // --- Daily revenue for chart (last N days) ---
    const dailyRevenue: number[] = [];
    const dailyLabels: string[] = [];
    for (let i = 0; i < periodDays; i++) {
      const day = new Date(calcStart);
      day.setDate(calcStart.getDate() + i);
      const dayStr = day.toISOString().split("T")[0];
      let dayTotal = 0;
      for (const b of rows) {
        if (b.check_in === dayStr) dayTotal += b.total ?? 0;
      }
      dailyRevenue.push(dayTotal);
      dailyLabels.push(dayStr);
    }

    // --- Sparkline data: daily revenue for the period (for KPI cards) ---
    const sparkRevenue = dailyRevenue;

    // --- Total revenue ---
    const totalRevenue = rows.reduce((sum, b) => sum + (b.total ?? 0), 0);

    // --- Occupancy ---
    const { first, last, daysInMonth } = getMonthBounds(0);
    const { first: lastFirst, last: lastLast, daysInMonth: lastDaysInMonth } = getMonthBounds(-1);

    const { count: roomCount } = await supabase
      .from("rooms")
      .select("id", { count: "exact", head: true })
      .in("property_id", targetIds)
      .eq("active", true);

    const totalRooms = roomCount ?? 0;

    function calcOccupancy(bookingRows: typeof rows, periodFirst: Date, periodLast: Date, pDays: number) {
      if (totalRooms === 0) return 0;
      let bookedNights = 0;
      for (const b of bookingRows) {
        const checkIn = new Date(b.check_in);
        const checkOut = new Date(b.check_out);
        const s = checkIn < periodFirst ? periodFirst : checkIn;
        const e = checkOut > periodLast ? periodLast : checkOut;
        if (e > s) bookedNights += Math.round((e.getTime() - s.getTime()) / 86400000);
      }
      return Math.round((bookedNights / (totalRooms * pDays)) * 100);
    }

    const occupancy = calcOccupancy(rows, first, last, daysInMonth);
    const lastOccupancy = calcOccupancy(rows, lastFirst, lastLast, lastDaysInMonth);
    const occupancyChange = lastOccupancy > 0
      ? occupancy - lastOccupancy
      : occupancy > 0 ? occupancy : 0;

    // --- ADR ---
    const totalNights = rows.reduce((sum, b) => {
      const nights = Math.round((new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000);
      return sum + Math.max(nights, 1);
    }, 0);
    const adr = totalNights > 0 ? Math.round(totalRevenue / totalNights) : 0;

    // --- Average stay ---
    const avgStay = rows.length > 0 ? +(totalNights / rows.length).toFixed(1) : 0;

    // --- Cancellation rate ---
    const { count: cancelledCount } = await supabase
      .from("bookings")
      .select("id, rooms!inner(property_id)", { count: "exact", head: true })
      .in("rooms.property_id", targetIds)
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
      dailyRevenue,
      dailyLabels,
      sparkRevenue,
      periodTotal,
      prevPeriodTotal,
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
