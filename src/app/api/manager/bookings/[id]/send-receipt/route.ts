import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { rateLimit } from "@/lib/rate-limit";
import { sendPaymentReceipt } from "@/lib/email/payment-receipt";
import { normalizeCurrency } from "@/lib/currency";

/**
 * Manager triggers a receipt email for a pay-at-property booking. The
 * Stripe path auto-fires the same email; this is purely the offline
 * (cash on arrival) escape hatch.
 *
 * Re-send is allowed — gated by rate-limit (5/min/booking).
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: bookingId } = await params;

  const rl = await rateLimit(`send-receipt:${bookingId}`, 5, 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select(`
      id, booking_ref, status, total, paid, extras,
      check_in, check_out,
      stripe_payment_intent_id, pending_payment_method,
      guests!inner(name, email, language),
      rooms!inner(name, property_id, properties!inner(name, address, settings, currency))
    `)
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propertyId = (room as { property_id?: string } | null)?.property_id;
  if (!propertyId) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
  if (!guest?.email) {
    return NextResponse.json({ error: "Guest has no email on file" }, { status: 400 });
  }

  const propertyNode = (room as { properties?: unknown }).properties;
  const property = (Array.isArray(propertyNode) ? propertyNode[0] : propertyNode) as
    | { name: string; address: string | null; settings: { vat_rate?: number } | null; currency?: string | null }
    | null;

  const checkIn = booking.check_in as string;
  const checkOut = booking.check_out as string;
  const nights = Math.max(
    1,
    Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86_400_000),
  );

  const extras = Array.isArray(booking.extras)
    ? (booking.extras as Array<{ name: string; price: number }>).map((e) => ({
        name: e.name,
        price: Number(e.price) || 0,
      }))
    : [];

  // After-response — receipt sending is best-effort, don't block the UI.
  after(async () => {
    try {
      await sendPaymentReceipt({
        guestName: guest.name,
        guestEmail: guest.email,
        bookingRef: booking.booking_ref as string,
        roomName: (room as { name?: string } | null)?.name ?? "Room",
        checkIn,
        checkOut,
        nights,
        total: Number(booking.total) || 0,
        paid: Number(booking.paid) || 0,
        extras,
        paymentMethod: "cash",
        stripeId: "",
        propertyName: property?.name ?? "",
        propertyAddress: property?.address ?? "",
        vatRate: Number(property?.settings?.vat_rate) || 0,
        currency: normalizeCurrency(property?.currency),
        language: (guest as { language?: string | null }).language,
      });
      await admin.from("audit_logs").insert({
        action: "send_receipt",
        resource_type: "booking",
        resource_id: bookingId,
        user_id: auth.user.id,
        metadata: {
          recipient_email: guest.email,
          amount: Number(booking.paid) || 0,
          method: "cash",
        },
      });
    } catch (err) {
      console.error("[send-receipt] failed", err);
    }
  });

  return NextResponse.json({ ok: true });
}
