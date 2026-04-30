import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendBalanceReminder } from "@/lib/email/balance";
import { dbErrorResponse } from "@/lib/api-error";

/**
 * Daily cron — send T-3 day reminders for upcoming balance charges.
 * Configured in vercel.json: 08:00 UTC daily (1h before charge-balances cron).
 *
 * Sends a reminder for any payment with status=scheduled, kind=balance, due_at
 * roughly 3 days from now (window 2.5d–3.5d to handle once-a-day cron drift).
 */

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const now = Date.now();
  const windowStart = new Date(now + 2.5 * 86400000).toISOString();
  const windowEnd = new Date(now + 3.5 * 86400000).toISOString();

  const { data: due, error } = await supabase
    .from("payments")
    .select(
      "id, amount, due_at, bookings!inner(booking_ref, check_in, guests(name, email), rooms(property_id))"
    )
    .eq("kind", "balance")
    .eq("status", "scheduled")
    .gte("due_at", windowStart)
    .lte("due_at", windowEnd);

  if (error) return dbErrorResponse(error, "cron/balance-reminders");

  let sent = 0;
  for (const payment of due || []) {
    const booking = Array.isArray(payment.bookings) ? payment.bookings[0] : payment.bookings;
    if (!booking) continue;
    const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
    if (!guest?.email) continue;

    let propertyName = "the property";
    const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
    if (room?.property_id) {
      const { data: prop } = await supabase
        .from("properties")
        .select("name")
        .eq("id", room.property_id)
        .single();
      if (prop?.name) propertyName = prop.name;
    }

    try {
      await sendBalanceReminder({
        guestName: guest.name || "Guest",
        guestEmail: guest.email,
        bookingRef: booking.booking_ref,
        propertyName,
        amount: payment.amount,
        checkIn: booking.check_in,
        dueDate: payment.due_at!,
      });
      sent++;
    } catch (err) {
      console.error("[balance-reminders] failed for booking", booking.booking_ref, err);
    }
  }

  return NextResponse.json({ checked: (due || []).length, sent });
}
