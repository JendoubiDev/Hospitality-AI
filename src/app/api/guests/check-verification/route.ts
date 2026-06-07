import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Returns whether the guest (by email) has already completed phone
 * verification on a previous booking. Used by the widget to auto-skip
 * the OTP step for returning verified guests.
 */

export async function GET(request: NextRequest) {
  // E2E bypass — the suite mounts the OTP block (and thus hits this probe)
  // once per test across two projects; 30/IP/15min would 429 mid-run. Same
  // guard-rail as the verify routes (opt-in env, locked off Vercel prod).
  const e2eBypass =
    process.env.E2E_OTP_BYPASS === "true" && process.env.VERCEL_ENV !== "production";

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rl = await rateLimit(`check-verify:${ip}`, 30, 15 * 60 * 1000);
    if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const email = request.nextUrl.searchParams.get("email")?.toLowerCase().trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ phone_verified: false });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("guests")
    .select("phone_verified")
    .eq("email", email)
    .maybeSingle();

  return NextResponse.json({
    phone_verified: !!data?.phone_verified,
  });
}
