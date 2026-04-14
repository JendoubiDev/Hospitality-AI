import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import ical, { ICalCalendarMethod } from "ical-generator";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Find the feed by export token
  const { data: feed, error: feedError } = await supabase
    .from("ical_feeds")
    .select("id, room_id, property_id, enabled")
    .eq("export_token", token)
    .eq("direction", "export")
    .single();

  if (feedError || !feed || !feed.enabled) {
    return NextResponse.json({ error: "Feed not found" }, { status: 404 });
  }

  // Get room info
  const { data: room } = await supabase
    .from("rooms")
    .select("name")
    .eq("id", feed.room_id)
    .single();

  // Get property info
  const { data: property } = await supabase
    .from("properties")
    .select("name")
    .eq("id", feed.property_id)
    .single();

  // Get all confirmed bookings for this room
  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, booking_ref, check_in, check_out, status, guests(name)")
    .eq("room_id", feed.room_id)
    .in("status", ["confirmed", "checked-in"])
    .order("check_in");

  // Build iCal
  const calendar = ical({
    name: `${property?.name || "Bedly"} - ${room?.name || "Room"}`,
    prodId: { company: "Bedly", product: "Channel Sync" },
    method: ICalCalendarMethod.PUBLISH,
  });

  if (bookings) {
    for (const booking of bookings) {
      const guest = (booking as Record<string, unknown>).guests as { name: string } | null;
      const guestArr = Array.isArray(guest) ? guest[0] : guest;

      calendar.createEvent({
        start: new Date(booking.check_in + "T14:00:00"),
        end: new Date(booking.check_out + "T11:00:00"),
        summary: `${guestArr?.name || "Booked"} - ${room?.name || "Room"}`,
        description: `Booking ref: ${booking.booking_ref || booking.id}`,
        id: booking.id,
        allDay: true,
      });
    }
  }

  // Also include imported OTA blocks for this room (to prevent circular sync)
  const { data: blocks } = await supabase
    .from("ical_blocks")
    .select("id, external_uid, summary, check_in, check_out, channel")
    .eq("room_id", feed.room_id);

  if (blocks) {
    for (const block of blocks) {
      calendar.createEvent({
        start: new Date(block.check_in + "T14:00:00"),
        end: new Date(block.check_out + "T11:00:00"),
        summary: block.summary || `Blocked (${block.channel})`,
        id: block.external_uid,
        allDay: true,
      });
    }
  }

  // Update last synced
  await supabase
    .from("ical_feeds")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("id", feed.id);

  const icsContent = calendar.toString();

  return new NextResponse(icsContent, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${room?.name || "room"}.ics"`,
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
}
