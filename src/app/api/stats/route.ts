import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const WEEK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getWeekBounds() {
  const now = new Date();
  // ISO week: Monday = 0
  const day = now.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = (day === 0 ? -6 : 1 - day);
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { monday, sunday };
}

function getMonthBounds() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { first, last, daysInMonth: last.getDate() };
}

function fmt(d: Date) {
  return d.toISOString().split("T")[0];
}

export async function GET() {
  try {
    const supabase = createAdminClient();

    // Fetch all non-cancelled bookings with room info
    const { data: bookings, error } = await supabase
      .from("bookings")
      .select("id, total, channel, check_in, check_out, room_id, rooms(name)")
      .neq("status", "cancelled");

    if (error) throw error;

    const rows = (bookings ?? []) as unknown as Array<{
      id: string;
      total: number;
      channel: string;
      check_in: string;
      check_out: string;
      room_id: string;
      rooms: { name: string } | null;
    }>;

    // --- totalRevenue ---
    const totalRevenue = rows.reduce((sum, b) => sum + (b.total ?? 0), 0);

    // --- weekRevenue ---
    const { monday, sunday } = getWeekBounds();
    const weekRevenue = Array(7).fill(0) as number[];

    for (const b of rows) {
      const checkIn = new Date(b.check_in);
      // Attribute the booking to the day it starts (check_in), if within this week
      if (checkIn >= monday && checkIn <= sunday) {
        // getDay(): 0=Sun, so we map to Mon=0..Sun=6
        const dayIndex = checkIn.getDay() === 0 ? 6 : checkIn.getDay() - 1;
        weekRevenue[dayIndex] += b.total ?? 0;
      }
    }

    // --- occupancy ---
    const { first, last, daysInMonth } = getMonthBounds();

    // Count total rooms
    const { count: roomCount } = await supabase
      .from("rooms")
      .select("id", { count: "exact", head: true })
      .eq("active", true);

    const totalRooms = roomCount ?? 0;
    let bookedNights = 0;

    if (totalRooms > 0) {
      for (const b of rows) {
        const checkIn = new Date(b.check_in);
        const checkOut = new Date(b.check_out);
        // Clamp to current month
        const start = checkIn < first ? first : checkIn;
        const end = checkOut > last ? last : checkOut;
        if (end > start) {
          const nights = Math.round((end.getTime() - start.getTime()) / 86400000);
          bookedNights += nights;
        }
      }
    }

    const occupancy =
      totalRooms > 0
        ? Math.round((bookedNights / (totalRooms * daysInMonth)) * 100)
        : 0;

    // --- channels ---
    const channelMap = new Map<string, { revenue: number; count: number }>();
    for (const b of rows) {
      const ch = b.channel ?? "direct";
      const existing = channelMap.get(ch) ?? { revenue: 0, count: 0 };
      channelMap.set(ch, {
        revenue: existing.revenue + (b.total ?? 0),
        count: existing.count + 1,
      });
    }

    const channels = Array.from(channelMap.entries())
      .map(([name, { revenue }]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        revenue,
        pct: totalRevenue > 0 ? Math.round((revenue / totalRevenue) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    // --- topRooms ---
    const roomMap = new Map<string, { name: string; revenue: number; bookings: number }>();
    for (const b of rows) {
      const roomName = b.rooms?.name ?? b.room_id;
      const existing = roomMap.get(b.room_id) ?? { name: roomName, revenue: 0, bookings: 0 };
      roomMap.set(b.room_id, {
        name: existing.name,
        revenue: existing.revenue + (b.total ?? 0),
        bookings: existing.bookings + 1,
      });
    }

    const topRooms = Array.from(roomMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return NextResponse.json({
      weekRevenue,
      weekLabels: WEEK_LABELS,
      totalRevenue,
      occupancy,
      channels,
      topRooms,
    });
  } catch (err) {
    console.error("[/api/stats]", err);
    return NextResponse.json({ error: "Failed to load stats" }, { status: 500 });
  }
}
