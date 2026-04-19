import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";

/**
 * GET /api/dashboard
 *
 * H-17: Returns all home-page data in a single request using parallel
 * Supabase queries via Promise.all — avoids N sequential round-trips.
 *
 * Response shape:
 * {
 *   todayCheckins:  Booking[],
 *   todayCheckouts: Booking[],
 *   occupancy:      { occupied: number; total: number; pct: number },
 *   todayRevenue:   number,
 *   pendingTasks:   number,
 *   recentBookings: Booking[],   // last 5
 * }
 */
export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const propertyId = await getPropertyId();
    const today = new Date().toISOString().split("T")[0];

    const [
      checkinsResult,
      checkoutsResult,
      occupiedResult,
      totalRoomsResult,
      pendingTasksResult,
      recentBookingsResult,
    ] = await Promise.all([
      // Today's check-ins
      supabase
        .from("bookings")
        .select("id, booking_ref, check_in, check_out, total, status, guests(name, email, phone), rooms!inner(name, emoji, property_id)")
        .eq("rooms.property_id", propertyId)
        .eq("check_in", today)
        .neq("status", "cancelled"),

      // Today's check-outs
      supabase
        .from("bookings")
        .select("id, booking_ref, check_in, check_out, total, status, guests(name, email, phone), rooms!inner(name, emoji, property_id)")
        .eq("rooms.property_id", propertyId)
        .eq("check_out", today)
        .neq("status", "cancelled"),

      // Currently occupied rooms (checked in before today, check-out after today)
      supabase
        .from("bookings")
        .select("room_id, rooms!inner(property_id)", { count: "exact", head: false })
        .eq("rooms.property_id", propertyId)
        .in("status", ["confirmed", "checked-in"])
        .lte("check_in", today)
        .gt("check_out", today),

      // Total active rooms
      supabase
        .from("rooms")
        .select("id", { count: "exact", head: true })
        .eq("property_id", propertyId)
        .eq("active", true),

      // Pending tasks count
      supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("property_id", propertyId)
        .neq("status", "done"),

      // Recent bookings (last 5)
      supabase
        .from("bookings")
        .select("id, booking_ref, check_in, check_out, total, status, created_at, guests(name, email), rooms!inner(name, emoji, property_id)")
        .eq("rooms.property_id", propertyId)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    // Today's revenue = sum of totals from today's check-ins
    const todayRevenue = (checkinsResult.data ?? []).reduce(
      (sum, b) => sum + ((b as { total?: number }).total ?? 0),
      0
    );

    const occupiedCount = occupiedResult.data?.length ?? 0;
    const totalRooms = totalRoomsResult.count ?? 0;
    const occupancyPct = totalRooms > 0 ? Math.round((occupiedCount / totalRooms) * 100) : 0;

    return NextResponse.json({
      todayCheckins: checkinsResult.data ?? [],
      todayCheckouts: checkoutsResult.data ?? [],
      occupancy: {
        occupied: occupiedCount,
        total: totalRooms,
        pct: occupancyPct,
      },
      todayRevenue,
      pendingTasks: pendingTasksResult.count ?? 0,
      recentBookings: recentBookingsResult.data ?? [],
    });
  } catch (err) {
    console.error("[/api/dashboard GET]", err);
    return NextResponse.json({ error: "Failed to load dashboard data" }, { status: 500 });
  }
}
