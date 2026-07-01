import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveNightlyRate, type RatePeriod } from "@/lib/pricing/booking-total";
import { rateLimit } from "@/lib/rate-limit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  // B-3 (audit): this route is public (booking widget) and hits the admin client
  // with a per-day price loop over ~92 days × rooms. Throttle per IP so it can't
  // be used to amplify DB load, and validate propertyId as a UUID so a bad param
  // is a clean 400 rather than a Postgres cast error.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`availability:${ip}`, 60, 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }

  const propertyId = request.nextUrl.searchParams.get("propertyId");
  if (!propertyId || !UUID_RE.test(propertyId)) {
    return NextResponse.json({ error: "A valid propertyId is required" }, { status: 400 });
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

  // Pull pricing fields needed by resolveNightlyRate: base price, weekend
  // price + weekend days for the legacy fallback, and the room_rate_periods
  // join for seasonal overrides. Narrower-wins resolution lives in
  // resolveNightlyRate so the calendar quote matches what RoomStep /
  // ReviewStep compute downstream.
  const { data: rooms } = await supabase
    .from("rooms")
    .select(
      "id, price, weekend_price, weekend_days, room_rate_periods(id, start_date, end_date, nightly_price, weekend_price, recurring_yearly)",
    )
    .eq("property_id", propertyId)
    .eq("active", true);

  const totalRooms = rooms?.length || 0;
  if (totalRooms === 0) {
    return NextResponse.json({ unavailable: [], days: [] });
  }

  type RoomRow = {
    id: string;
    price: number | string;
    weekend_price: number | string | null;
    weekend_days: number[] | null;
    room_rate_periods: Array<{
      id: string;
      start_date: string;
      end_date: string;
      nightly_price: number | string;
      weekend_price: number | string | null;
      recurring_yearly: boolean;
    }> | null;
  };

  // Pre-normalise rooms once so the per-day loop just passes the cached
  // shape to resolveNightlyRate.
  const normalisedRooms = (rooms as RoomRow[]).map((r) => {
    const periods: RatePeriod[] = (r.room_rate_periods ?? []).map((p) => ({
      id: p.id,
      start_date: p.start_date,
      end_date: p.end_date,
      nightly_price: Number(p.nightly_price),
      weekend_price: p.weekend_price != null ? Number(p.weekend_price) : null,
      recurring_yearly: Boolean(p.recurring_yearly),
    }));
    return {
      id: r.id,
      price: Number(r.price),
      weekend_price: r.weekend_price != null ? Number(r.weekend_price) : null,
      weekend_days: Array.isArray(r.weekend_days) ? r.weekend_days : [5, 6],
      periods,
    };
  });

  const roomIds = normalisedRooms.map((r) => r.id);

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

    // Lowest per-night across rooms still available that night, applying
    // seasonal rate periods (narrower-wins) and weekend overrides — same
    // logic the booking total uses, so the calendar quote matches the
    // checkout breakdown.
    let lowestPrice: number | null = null;
    if (!allBooked) {
      for (const room of normalisedRooms) {
        if (bookedRoomIds.has(room.id)) continue;
        const dow = d.getUTCDay();
        const isWeekend = room.weekend_days.includes(dow);
        const nightly = resolveNightlyRate(
          {
            price: room.price,
            weekend_price: room.weekend_price,
            weekend_days: room.weekend_days,
            rate_periods: room.periods,
          },
          d,
          room.periods,
          isWeekend,
        );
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
