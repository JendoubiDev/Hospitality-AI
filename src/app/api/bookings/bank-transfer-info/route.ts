import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readBankTransfer, formatIban } from "@/lib/bank-transfer";

/**
 * Public endpoint — returns the bank transfer details for a specific booking ref.
 * No auth required; anyone holding a valid booking_ref can fetch. This is OK
 * because the IBAN is meant to be paid into, and the booking ref is the same
 * reference code the guest needs anyway.
 */

export async function GET(request: NextRequest) {
  const ref = request.nextUrl.searchParams.get("ref");
  if (!ref) return NextResponse.json({ error: "Missing ref" }, { status: 400 });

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

  if (booking.pending_payment_method !== "bank_transfer") {
    return NextResponse.json({ error: "No bank transfer pending for this booking" }, { status: 400 });
  }

  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;

  let propertyName = "the property";
  let bankTransfer = readBankTransfer({});
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("name, settings")
      .eq("id", room.property_id)
      .single();
    if (prop?.name) propertyName = prop.name;
    bankTransfer = readBankTransfer((prop?.settings || {}) as Record<string, unknown>);
  }

  return NextResponse.json({
    booking_ref: booking.booking_ref,
    status: booking.status,
    guest_name: guest?.name || "",
    room_name: room?.name || "Room",
    property_name: propertyName,
    check_in: booking.check_in,
    amount_due: (booking.total || 0) - (booking.paid || 0),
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
