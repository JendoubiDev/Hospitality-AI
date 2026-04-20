import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";

/**
 * Daily cron — cancel bookings whose bank-transfer deadline has passed.
 * Configured in vercel.json: 07:00 UTC daily.
 */

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: expired, error } = await supabase
    .from("bookings")
    .select("id, booking_ref")
    .eq("status", "pending")
    .eq("pending_payment_method", "bank_transfer")
    .lte("payment_due_at", nowIso);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let cancelled = 0;
  for (const b of expired || []) {
    const { error: updateErr } = await supabase
      .from("bookings")
      .update({ status: "cancelled", pending_payment_method: null, payment_due_at: null })
      .eq("id", b.id);
    if (!updateErr) {
      cancelled++;
      notifySlack(`Auto-cancelled: #${b.booking_ref} (bank transfer deadline expired)`, "booking");
    }
  }

  return NextResponse.json({ checked: (expired || []).length, cancelled });
}
