import { NextRequest, NextResponse } from "next/server";
import { submitBooking } from "@/lib/actions/booking";

export async function POST(request: NextRequest) {
  const body = await request.json();

  console.log("[booking] Creating booking for", body.guest?.email, "RESEND_KEY exists:", !!process.env.RESEND_API_KEY);

  const result = await submitBooking({
    room_id: body.room_id,
    check_in: body.check_in,
    check_out: body.check_out,
    guest: body.guest,
    extras: body.extras,
    total: body.total,
    payMethod: body.payMethod,
    group_ref: body.group_ref,
  });

  console.log("[booking] Booking created:", result.bookingRef);

  return NextResponse.json(result);
}
