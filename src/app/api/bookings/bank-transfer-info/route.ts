import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readBankTransfer, formatIban } from "@/lib/bank-transfer";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Public endpoint — returns the bank transfer details for a specific booking.
 * Requires both the booking ref and the guest email (second factor) so
 * booking-ref enumeration cannot harvest per-property IBAN + bank details.
 * Rate-limited by IP to back-stop brute force.
 */

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`bank-info:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const ref = request.nextUrl.searchParams.get("ref");
  const email = request.nextUrl.searchParams.get("email")?.trim().toLowerCase();
  if (!ref) return NextResponse.json({ error: "Missing ref" }, { status: 400 });
  if (!email) return NextResponse.json({ error: "Email required for verification" }, { status: 400 });

  const supabase = createAdminClient();

  const { data: booking, error } = await supabase
    .from("bookings")
    .select(
      "booking_ref, check_in, total, paid, status, pending_payment_method, payment_due_at, payment_receipt_url, guests(name, email), rooms(name, property_id)"
    )
    .eq("booking_ref", ref)
    .single();

  if (error || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const guestForCheck = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
  if (!guestForCheck?.email || guestForCheck.email.trim().toLowerCase() !== email) {
    // Same response shape/status as "not found" to avoid enumeration oracles.
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (booking.pending_payment_method !== "bank_transfer") {
    return NextResponse.json({ error: "No bank transfer pending for this booking" }, { status: 400 });
  }

  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;

  let propertyName = "the property";
  let bankTransfer = readBankTransfer({});
  let propertyCurrency = "EUR";
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("name, settings, currency")
      .eq("id", room.property_id)
      .single();
    if (prop?.name) propertyName = prop.name;
    bankTransfer = readBankTransfer((prop?.settings || {}) as Record<string, unknown>);
    if ((prop as { currency?: string | null } | null)?.currency) {
      propertyCurrency = (prop as { currency?: string | null }).currency!;
    }
  }

  return NextResponse.json({
    booking_ref: booking.booking_ref,
    status: booking.status,
    guest_name: guest?.name || "",
    room_name: room?.name || "Room",
    property_name: propertyName,
    check_in: booking.check_in,
    amount_due: (booking.total || 0) - (booking.paid || 0),
    currency: propertyCurrency,
    payment_due_at: booking.payment_due_at,
    receipt_uploaded: !!booking.payment_receipt_url,
    bank: {
      iban: bankTransfer.iban,
      iban_pretty: formatIban(bankTransfer.iban),
      account_holder: bankTransfer.account_holder,
      bank_name: bankTransfer.bank_name,
      bic: bankTransfer.bic,
      instructions: bankTransfer.instructions,
    },
  });
}
