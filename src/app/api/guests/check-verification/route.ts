import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Returns whether the guest (by email) has already completed phone
 * verification on a previous booking. Used by the widget to auto-skip
 * the OTP step for returning verified guests.
 */

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`check-verify:${ip}`, 30, 15 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const email = request.nextUrl.searchParams.get("email")?.toLowerCase().trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ phone_verified: false });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("guests")
    .select("phone_verified, phone")
    .eq("email", email)
    .maybeSingle();

  return NextResponse.json({
    phone_verified: !!data?.phone_verified,
    known_phone: data?.phone || null,
  });
}
