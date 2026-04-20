import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { readBankTransfer, formatIban } from "@/lib/bank-transfer";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const { data: booking, error } = await supabase
    .from("bookings")
    .select("id, booking_ref, total, paid, pending_payment_method, payment_due_at, payment_receipt_url, rooms(property_id)")
    .eq("id", id)
    .single();

  if (error || !booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;

  let iban = "";
  if (room?.property_id) {
    const admin = createAdminClient();
    const { data: prop } = await admin
      .from("properties")
      .select("settings")
      .eq("id", room.property_id)
      .single();
    iban = readBankTransfer((prop?.settings || {}) as Record<string, unknown>).iban;
  }

  let receiptSignedUrl: string | null = null;
  if (booking.payment_receipt_url) {
    const admin = createAdminClient();
    const { data: signed } = await admin.storage
      .from("documents")
      .createSignedUrl(booking.payment_receipt_url, 300);
    receiptSignedUrl = signed?.signedUrl || null;
  }

  return NextResponse.json({
    pending_payment_method: booking.pending_payment_method,
    payment_due_at: booking.payment_due_at,
    payment_receipt_url: booking.payment_receipt_url,
    receipt_signed_url: receiptSignedUrl,
    amount_due: (booking.total || 0) - (booking.paid || 0),
    iban_pretty: formatIban(iban),
    booking_ref: booking.booking_ref,
  });
}
