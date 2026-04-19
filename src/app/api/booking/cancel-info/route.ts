import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = rateLimit(`cancel-info:${ip}`, 20, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const ref = request.nextUrl.searchParams.get("ref");
  if (!ref) return NextResponse.json({ error: "Missing ref" }, { status: 400 });

  const supabase = createAdminClient();

  const { data: booking, error } = await supabase
    .from("bookings")
    .select("id, booking_ref, check_in, check_out, total, paid, status, guests(name, email), rooms(name, property_id)")
    .eq("booking_ref", ref)
    .single();

  if (error || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  // Mask guest name — first name + initial of last name only
  const fullName = guest?.name || "Guest";
  const parts = fullName.split(" ");
  const maskedName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];

  // Get cancellation policy from property settings
  let policyType = "flexible-48h";
  let policyHours = 48;
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings")
      .eq("id", room.property_id)
      .single();
    const settings = (prop?.settings || {}) as Record<string, unknown>;
    policyType = (settings.cancellation_policy as string) || "flexible-48h";
  }

  const policyMap: Record<string, { label: string; hours: number }> = {
    "flexible-48h": { label: "Free cancellation up to 48 hours before check-in", hours: 48 },
    "flexible-7d": { label: "Free cancellation up to 7 days before check-in", hours: 168 },
    "non-refundable": { label: "Non-refundable", hours: 0 },
  };
  const policy = policyMap[policyType] || policyMap["flexible-48h"];
  policyHours = policy.hours;

  // Calculate hours until check-in
  const checkInDate = new Date(booking.check_in + "T15:00:00");
  const hoursUntilCheckin = (checkInDate.getTime() - Date.now()) / (1000 * 60 * 60);
  const canCancelFree = policyHours > 0 && hoursUntilCheckin > policyHours;

  return NextResponse.json({
    booking_ref: booking.booking_ref,
    room_name: room?.name || "Room",
    check_in: booking.check_in,
    check_out: booking.check_out,
    total: booking.paid || booking.total || 0,
    status: booking.status,
    guest_name: maskedName,
    cancellation_policy: {
      type: policyType,
      label: policy.label,
      hours: policyHours,
      refundable: policyHours > 0,
    },
    can_cancel_free: canCancelFree,
    hours_until_checkin: Math.max(0, hoursUntilCheckin),
  });
}
