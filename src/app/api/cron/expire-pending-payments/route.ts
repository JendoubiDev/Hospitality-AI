import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";

/**
 * Daily cron — cancel pending bookings that are stuck waiting for something:
 *   1. Bank transfer that never arrived (payment_due_at passed)
 *   2. Email verification that was never completed within 6h of booking
 *
 * Configured in vercel.json: 07:00 UTC daily.
 */

const EMAIL_VERIFICATION_WINDOW_HOURS = 6;

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const nowIso = new Date().toISOString();

  // 1. Expired bank transfers
  const { data: transferExpired } = await supabase
    .from("bookings")
    .select("id, booking_ref")
    .eq("status", "pending")
    .eq("pending_payment_method", "bank_transfer")
    .lte("payment_due_at", nowIso);

  let cancelledTransfers = 0;
  for (const b of transferExpired || []) {
    const { error: updateErr } = await supabase
      .from("bookings")
      .update({ status: "cancelled", pending_payment_method: null, payment_due_at: null })
      .eq("id", b.id);
    if (!updateErr) {
      cancelledTransfers++;
      notifySlack(`Auto-cancelled: #${b.booking_ref} (bank transfer deadline expired)`, "booking");
    }
  }

  // 2. Expired email verifications — pending bookings older than 6h with an
  // email_verifications row that was never confirmed.
  const cutoffIso = new Date(Date.now() - EMAIL_VERIFICATION_WINDOW_HOURS * 3600 * 1000).toISOString();

  const { data: unverified } = await supabase
    .from("email_verifications")
    .select("id, booking_id, bookings!inner(booking_ref, status, created_at)")
    .is("verified_at", null)
    .lte("expires_at", nowIso);

  let cancelledUnverified = 0;
  for (const v of unverified || []) {
    const booking = Array.isArray(v.bookings) ? v.bookings[0] : v.bookings;
    if (!booking || booking.status !== "pending") continue;
    if (booking.created_at > cutoffIso) continue; // Not old enough yet
    const { error: updateErr } = await supabase
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("id", v.booking_id);
    if (!updateErr) {
      cancelledUnverified++;
      notifySlack(`Auto-cancelled: #${booking.booking_ref} (email never verified)`, "booking");
    }
  }

  return NextResponse.json({
    cancelled_transfers: cancelledTransfers,
    cancelled_unverified: cancelledUnverified,
  });
}
