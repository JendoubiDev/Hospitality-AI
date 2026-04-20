import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { notifySlack } from "@/lib/slack";

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const body = await request.json();
  const { booking_id, action } = body;
  if (!booking_id || !["confirm", "cancel"].includes(action)) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { data: booking, error } = await supabase
    .from("bookings")
    .select("id, booking_ref, total, paid, pending_payment_method")
    .eq("id", booking_id)
    .single();

  if (error || !booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  if (!booking.pending_payment_method) {
    return NextResponse.json({ error: "No pending payment on this booking" }, { status: 400 });
  }

  if (action === "confirm") {
    const { error: updateErr } = await supabase
      .from("bookings")
      .update({
        status: "confirmed",
        paid: booking.total,
        pending_payment_method: null,
        payment_due_at: null,
      })
      .eq("id", booking.id);
    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

    // Record the manual payment so P&L and stats stay consistent.
    await supabase.from("payments").insert({
      booking_id: booking.id,
      amount: booking.total || 0,
      kind: "full",
      status: "completed",
      method: booking.pending_payment_method === "bank_transfer" ? "bank_transfer" : "cash",
    });

    notifySlack(`Payment confirmed manually: #${booking.booking_ref} (${booking.pending_payment_method})`, "payment");
    return NextResponse.json({ success: true });
  }

  // Cancel path — manager rejected the transfer (or it never arrived)
  const { error: updateErr } = await supabase
    .from("bookings")
    .update({ status: "cancelled", pending_payment_method: null, payment_due_at: null })
    .eq("id", booking.id);
  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

  notifySlack(`Booking cancelled by manager: #${booking.booking_ref} (no payment received)`, "booking");
  return NextResponse.json({ success: true });
}
