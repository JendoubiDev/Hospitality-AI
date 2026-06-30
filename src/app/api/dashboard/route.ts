import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/dashboard
 *
 * H-17: Returns all home-page data in a single request using parallel
 * Supabase queries via Promise.all — avoids N sequential round-trips.
 *
 * Scope-aware: when scope=all, KPIs are aggregated/weighted across all
 * owned properties. When scope=single, only that property's data is used.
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
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    // E-5: honour an explicit ?property_id (scope-sensitive client fetch) over
    // the cookie, mirroring tasks/bookings/rooms — avoids the cookie-propagation
    // race (#299). Falls back to the cookie-derived scope when absent/foreign.
    const ownedScoped = await getScopedPropertyIds(auth.user.id);
    const explicitPropertyId = request.nextUrl.searchParams.get("property_id");
    const scopedIds =
      explicitPropertyId && ownedScoped.includes(explicitPropertyId)
        ? [explicitPropertyId]
        : ownedScoped;
    if (scopedIds.length === 0) {
      return NextResponse.json({
        todayCheckins: [],
        todayCheckouts: [],
        occupancy: { occupied: 0, total: 0, pct: 0 },
        todayRevenue: 0,
        pendingTasks: 0,
        recentBookings: [],
      });
    }

    const admin = createAdminClient();
    const today = new Date().toISOString().split("T")[0];

    const [
      checkinsResult,
      checkoutsResult,
      occupiedResult,
      totalRoomsResult,
      pendingTasksResult,
      recentBookingsResult,
      pendingBookingsResult,
    ] = await Promise.all([
      // Today's check-ins
      supabase
        .from("bookings")
        .select("id, booking_ref, room_id, check_in, check_out, total, status, guests(name, email, phone), rooms!inner(name, emoji, property_id)")
        .in("rooms.property_id", scopedIds)
        .eq("check_in", today)
        .neq("status", "cancelled"),

      // Today's check-outs
      supabase
        .from("bookings")
        .select("id, booking_ref, room_id, check_in, check_out, total, status, guests(name, email, phone), rooms!inner(name, emoji, property_id)")
        .in("rooms.property_id", scopedIds)
        .eq("check_out", today)
        .neq("status", "cancelled"),

      // Currently occupied rooms (checked in before today, check-out after today)
      supabase
        .from("bookings")
        .select("room_id, rooms!inner(property_id)", { count: "exact", head: false })
        .in("rooms.property_id", scopedIds)
        .in("status", ["confirmed", "checked-in"])
        .lte("check_in", today)
        .gt("check_out", today),

      // Total active rooms across scoped properties
      admin
        .from("rooms")
        .select("id", { count: "exact", head: true })
        .in("property_id", scopedIds)
        .eq("active", true),

      // Pending tasks count across scoped properties
      supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .in("property_id", scopedIds)
        .neq("status", "done"),

      // Recent bookings (last 5) across scoped properties
      supabase
        .from("bookings")
        .select("id, booking_ref, check_in, check_out, total, status, created_at, guests(name, email), rooms!inner(name, emoji, property_id)")
        .in("rooms.property_id", scopedIds)
        .order("created_at", { ascending: false })
        .limit(5),

      // Pending bookings count across scoped properties (D-5: the home alert
      // must count ALL pending, not just those in the first 20-row page).
      supabase
        .from("bookings")
        .select("id, rooms!inner(property_id)", { count: "exact", head: true })
        .in("rooms.property_id", scopedIds)
        .eq("status", "pending"),
    ]);

    // Today's revenue = sum of totals from today's check-ins
    const todayRevenue = (checkinsResult.data ?? []).reduce(
      (sum, b) => sum + ((b as { total?: number }).total ?? 0),
      0
    );

    // Occupancy: rooms currently occupied / total active rooms across scope
    const occupiedCount = occupiedResult.data?.length ?? 0;
    const totalRooms = totalRoomsResult.count ?? 0;
    const occupancyPct = totalRooms > 0 ? Math.round((occupiedCount / totalRooms) * 100) : 0;

    // Room-status sets for the home grid (D-5): computed server-side over ALL
    // bookings, not the capped client page.
    const occupiedRoomIds = (occupiedResult.data ?? [])
      .map((b) => (b as { room_id?: string }).room_id)
      .filter((id): id is string => Boolean(id));
    const cleaningRoomIds = (checkoutsResult.data ?? [])
      .filter((b) => (b as { status?: string }).status === "checked-out")
      .map((b) => (b as { room_id?: string }).room_id)
      .filter((id): id is string => Boolean(id));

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
      pendingBookings: pendingBookingsResult.count ?? 0,
      occupiedRoomIds,
      cleaningRoomIds,
      recentBookings: recentBookingsResult.data ?? [],
    });
  } catch (err) {
    console.error("[/api/dashboard GET]", err);
    return NextResponse.json({ error: "Failed to load dashboard data" }, { status: 500 });
  }
}
