import { NextRequest, NextResponse } from "next/server";
import { submitBooking } from "@/lib/actions/booking";
import { guestBookingSchema } from "@/lib/validations";
import { auditLog } from "@/lib/audit-log";
import { notifySlack } from "@/lib/slack";
import { rateLimit } from "@/lib/rate-limit";
import { getPropertyByRoomId } from "@/lib/supabase/get-property-id";
import { requireLimitForProperty } from "@/lib/plans/server";

export async function POST(request: NextRequest) {
  try {
    // Rate limit: 10 bookings per 15 minutes per IP
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = await rateLimit(`booking:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const body = await request.json();
    const parsed = guestBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    // Idempotency: check for duplicate booking (same room + dates + guest email within 60s)
    const idempotencyKey = `${parsed.data.room_id}:${parsed.data.check_in}:${parsed.data.check_out}:${parsed.data.guest?.email}`;
    const dupCheck = await rateLimit(`booking-dedup:${idempotencyKey}`, 1, 60 * 1000);
    if (!dupCheck.success) {
      return NextResponse.json({ error: "Duplicate booking detected. Please wait before trying again." }, { status: 409 });
    }

    // Plan limit: maxBookingsPerMonth — derive property from room_id (public route, no session)
    const bookingProperty = await getPropertyByRoomId(parsed.data.room_id);
    if (bookingProperty) {
      const limitGate = await requireLimitForProperty(bookingProperty.id, "bookings_month");
      if (limitGate) return limitGate;
    }

    const result = await submitBooking({
      room_id: parsed.data.room_id,
      check_in: parsed.data.check_in,
      check_out: parsed.data.check_out,
      guest: parsed.data.guest,
      extras: parsed.data.extras,
      total: parsed.data.total,
      payMethod: parsed.data.payMethod,
      group_ref: parsed.data.group_ref,
    });

    auditLog({
      action: "booking.create",
      resourceId: result.bookingRef,
      resourceType: "booking",
      metadata: { room_id: parsed.data.room_id, guest_email: parsed.data.guest?.email },
      ip: request.headers.get("x-forwarded-for")?.split(",")[0],
    });

    notifySlack(`New booking: ${parsed.data.guest?.name} — ${parsed.data.check_in} to ${parsed.data.check_out}`, "booking");

    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/bookings POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
