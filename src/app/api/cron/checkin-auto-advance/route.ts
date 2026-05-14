import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";

/**
 * GET /api/cron/checkin-auto-advance
 *
 * Runs at 00:05 UTC daily (vercel.json).
 * Advances checkin_status from 'ready' → 'done' for all bookings whose
 * check_in date is today or in the past — the guest is now in the property
 * and the manual "send access" window has closed.
 */
export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const admin = createAdminClient();
  const today = new Date().toISOString().split("T")[0];

  const { data, error } = await admin
    .from("bookings")
    .update({ checkin_status: "done" })
    .eq("checkin_status", "ready")
    .lte("check_in", today)
    .select("id");

  if (error) {
    console.error("[checkin-auto-advance] Supabase error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const advanced = data?.length ?? 0;
  console.log(`[checkin-auto-advance] Advanced ${advanced} booking(s) ready→done for date ≤ ${today}`);

  return NextResponse.json({ success: true, advanced, date: today });
}
