import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import { notifyHostCheckIn, notifyHostCheckOut } from "@/lib/push/notify-host";

/**
 * GET /api/cron/checkin-auto-advance
 *
 * Runs at 00:05 UTC daily (vercel.json).
 * Advances checkin_status from 'ready' → 'done' for all bookings whose
 * check_in date is today or in the past — the guest is now in the property
 * and the manual "send access" window has closed.
 *
 * Also fires host push notifications:
 *  - check_in  → for every booking advanced ready→done in this run
 *  - check_out → for every booking whose check_out date is exactly today
 *                (idempotent: each booking's check_out date is hit once
 *                by this daily cron, no flag needed)
 */
export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const admin = createAdminClient();
  const today = new Date().toISOString().split("T")[0];

  // Advance ready→done. Select rich fields so we can fire host push
  // notifications without a second round trip.
  const { data, error } = await admin
    .from("bookings")
    .update({ checkin_status: "done" })
    .eq("checkin_status", "ready")
    .lte("check_in", today)
    .select("id, booking_ref, guests(name), rooms(name, property_id)");

  if (error) {
    console.error("[checkin-auto-advance] Supabase error:", error);
    Sentry.captureException(error, { extra: { context: "cron/checkin-auto-advance", today } });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const advanced = data?.length ?? 0;

  // Fire check-in pushes (fire-and-forget — never blocks the cron response).
  for (const b of data ?? []) {
    const guest = Array.isArray(b.guests) ? b.guests[0] : b.guests;
    const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
    const propertyId = (room as { property_id?: string } | null)?.property_id;
    if (!propertyId) continue;
    notifyHostCheckIn(propertyId, {
      guestName: (guest as { name?: string | null } | null)?.name ?? null,
      roomName: (room as { name?: string | null } | null)?.name ?? null,
      bookingRef: b.booking_ref as string,
      bookingId: b.id as string,
    });
  }

  // Departures: bookings whose check_out date is today. We don't transition
  // booking.status here (that's still a host-initiated action via the
  // checkOutGuest server action) — we only nudge the host that the
  // departure is happening so they can close out the stay.
  const { data: departures, error: depErr } = await admin
    .from("bookings")
    .select("id, booking_ref, status, guests(name), rooms(name, property_id)")
    .eq("check_out", today)
    .in("status", ["confirmed", "checked-in"]);
  if (depErr) {
    console.error("[checkin-auto-advance] departures lookup error:", depErr);
  }
  const departed = departures?.length ?? 0;
  for (const b of departures ?? []) {
    const guest = Array.isArray(b.guests) ? b.guests[0] : b.guests;
    const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms;
    const propertyId = (room as { property_id?: string } | null)?.property_id;
    if (!propertyId) continue;
    notifyHostCheckOut(propertyId, {
      guestName: (guest as { name?: string | null } | null)?.name ?? null,
      roomName: (room as { name?: string | null } | null)?.name ?? null,
      bookingRef: b.booking_ref as string,
      bookingId: b.id as string,
    });
  }

  console.log(
    `[checkin-auto-advance] Advanced ${advanced} booking(s) ready→done; notified ${departed} departure(s) for date ${today}`,
  );

  return NextResponse.json({ success: true, advanced, departed, date: today });
}
