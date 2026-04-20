import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPolicy, calculateRefund, describePolicy } from "@/lib/cancellation-policy";

export async function GET(request: NextRequest) {
  const ref = request.nextUrl.searchParams.get("ref");
  if (!ref) return NextResponse.json({ error: "Missing ref" }, { status: 400 });

  const supabase = createAdminClient();

  const { data: booking, error } = await supabase
    .from("bookings")
    .select(
      "id, booking_ref, check_in, check_out, total, paid, status, cancellation_policy_snapshot, guests(name, email), rooms(name, property_id)"
    )
    .eq("booking_ref", ref)
    .single();

  if (error || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;

  // Prefer snapshot; fall back to current property policy for legacy bookings
  let policy = booking.cancellation_policy_snapshot
    ? readPolicy({ cancellation_policy: booking.cancellation_policy_snapshot })
    : null;
  if (!policy && room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings")
      .eq("id", room.property_id)
      .single();
    policy = readPolicy((prop?.settings || {}) as Record<string, unknown>);
  }
  if (!policy) policy = readPolicy({});

  const totalPaid = booking.paid || booking.total || 0;
  const refund = calculateRefund(policy, booking.check_in, totalPaid);
  const tiers_breakdown = describePolicy(policy, booking.check_in);

  return NextResponse.json({
    booking_ref: booking.booking_ref,
    room_name: room?.name || "Room",
    check_in: booking.check_in,
    check_out: booking.check_out,
    total: totalPaid,
    status: booking.status,
    guest_name: guest?.name || "Guest",
    cancellation_policy: {
      type: policy.type,
      preset: policy.preset,
      tiers: policy.tiers,
      custom_text: policy.custom_text || null,
    },
    tiers_breakdown,
    refund: {
      amount: refund.refund_amount,
      percent: refund.refund_percent,
      reason: refund.reason,
    },
    can_cancel_free: refund.refund_percent === 100,
    days_until_checkin: refund.days_until_checkin,
    hours_until_checkin: Math.max(0, refund.days_until_checkin * 24),
  });
}
