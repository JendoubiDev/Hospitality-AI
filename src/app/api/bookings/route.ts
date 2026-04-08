import { NextRequest, NextResponse } from "next/server";
import { submitBooking } from "@/lib/actions/booking";

export async function POST(request: NextRequest) {
  const body = await request.json();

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

  return NextResponse.json(result);
}
