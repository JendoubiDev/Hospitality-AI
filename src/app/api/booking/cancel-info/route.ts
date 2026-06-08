import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPolicy, calculateRefund, describePolicy } from "@/lib/cancellation-policy";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  // E2E bypass — the cancel page loads cancel-info on every render; a full
  // run blows past 20/IP/15min. Same guard-rail as the cancel POST.
  const e2eBypass = isE2ERateLimitBypass();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rl = await rateLimit(`cancel-info:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }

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
  // Mask guest name — first name + initial of last name only
  const fullName = guest?.name || "Guest";
  const parts = fullName.split(" ");
  const maskedName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];

  // Prefer snapshot; fall back to current property policy for legacy bookings
  let policy = booking.cancellation_policy_snapshot
    ? readPolicy({ cancellation_policy: booking.cancellation_policy_snapshot })
    : null;
  let propertyCurrency: string | null = null;
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings, currency")
      .eq("id", room.property_id)
      .single();
    if (!policy) {
      policy = readPolicy((prop?.settings || {}) as Record<string, unknown>);
    }
    propertyCurrency = (prop as { currency?: string | null } | null)?.currency ?? null;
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
    guest_name: maskedName,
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
    currency: propertyCurrency ?? "EUR",
  });
}
