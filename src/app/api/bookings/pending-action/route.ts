import { after, NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { notifySlack } from "@/lib/slack";
import { sendPaymentReceipt } from "@/lib/email/payment-receipt";
import { normalizeCurrency } from "@/lib/currency";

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
    .select("id, booking_ref, check_in, check_out, total, paid, extras, pending_payment_method, guests(name, email, language), rooms(name, property_id)")
    .eq("id", booking_id)
    .single();

  if (error || !booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  if (!booking.pending_payment_method) {
    return NextResponse.json({ error: "No pending payment on this booking" }, { status: 400 });
  }

  if (action === "confirm") {
    const amountReconciled = Math.max(0, (booking.total || 0) - (booking.paid || 0));

    const { error: updateErr } = await supabase
      .from("bookings")
      .update({
        status: "confirmed",
        paid: booking.total,
        pending_payment_method: null,
        payment_due_at: null,
      })
      .eq("id", booking.id);
    if (updateErr) return NextResponse.json({ error: "Internal server error" }, { status: 500 });

    // Record the manual payment so P&L and stats stay consistent.
    const { error: paymentErr } = await supabase.from("payments").insert({
      booking_id: booking.id,
      amount: amountReconciled,
      kind: "full",
      status: "completed",
      method: booking.pending_payment_method === "bank_transfer" ? "bank_transfer" : "cash",
    });
    if (paymentErr) return NextResponse.json({ error: "Internal server error" }, { status: 500 });

    if (booking.pending_payment_method === "bank_transfer" && amountReconciled > 0) {
      after(async () => {
        try {
          const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
          const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;

          let propertyName = "Your Property";
          let propertyAddress = "";
          let vatRate = 0;
          let propertyCurrency = "EUR";
          if (room?.property_id) {
            const { data: property } = await supabase
              .from("properties")
              .select("name, address, settings, currency")
              .eq("id", room.property_id)
              .single();
            if (property) {
              propertyName = property.name || propertyName;
              propertyAddress = property.address || propertyAddress;
              vatRate = (property.settings as { vatRate?: number })?.vatRate || 0;
              propertyCurrency = (property as { currency?: string | null }).currency || "EUR";
            }
          }

          const nights = Math.round(
            (new Date(booking.check_out).getTime() - new Date(booking.check_in).getTime()) /
              (1000 * 60 * 60 * 24)
          );
          const extras = Array.isArray(booking.extras)
            ? (booking.extras as Array<{ name: string; price: number }>)
            : [];

          await sendPaymentReceipt({
            guestName: guest?.name || "Guest",
            guestEmail: guest?.email || "",
            bookingRef: booking.booking_ref,
            roomName: room?.name || "Room",
            checkIn: booking.check_in,
            checkOut: booking.check_out,
            nights,
            total: booking.total || amountReconciled,
            paid: amountReconciled,
            extras,
            paymentMethod: "bank_transfer",
            stripeId: "",
            propertyName,
            propertyAddress,
            vatRate,
            currency: normalizeCurrency(propertyCurrency),
            language: (guest as { language?: string | null } | null)?.language,
          });
        } catch (receiptErr) {
          console.error("[pending-action] bank transfer receipt failed:", receiptErr);
        }
      });
    }

    notifySlack(`Payment confirmed manually: #${booking.booking_ref} (${booking.pending_payment_method})`, "payment");
    return NextResponse.json({ success: true });
  }

  // Cancel path — manager rejected the transfer (or it never arrived)
  const { error: updateErr } = await supabase
    .from("bookings")
    .update({ status: "cancelled", pending_payment_method: null, payment_due_at: null })
    .eq("id", booking.id);
  if (updateErr) return NextResponse.json({ error: "Internal server error" }, { status: 500 });

  notifySlack(`Booking cancelled by manager: #${booking.booking_ref} (no payment received)`, "booking");
  return NextResponse.json({ success: true });
}
