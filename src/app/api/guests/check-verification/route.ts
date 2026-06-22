import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";

/**
 * Returns whether the guest has already completed phone verification on a
 * previous booking. Used by the widget to auto-skip the OTP step for returning
 * verified guests.
 *
 * #313: keyed on email AND the current phone. A returning guest who verified
 * one number but now types a DIFFERENT one must NOT short-circuit the OTP — the
 * new, unverified number would otherwise be silently accepted on an unpaid
 * booking. We compare the submitted `phone` (digits only) to the stored one;
 * `phone_verified` is returned true only when the flag is set AND the numbers
 * match. The phone is compared server-side and never echoed back.
 */
function digitsOnly(s: string | null | undefined): string {
  return (s ?? "").replace(/\D/g, "");
}

export async function GET(request: NextRequest) {
  // E2E bypass — the suite mounts the OTP block (and thus hits this probe)
  // once per test across two projects; 30/IP/15min would 429 mid-run. Same
  // guard-rail as the verify routes (opt-in env, locked off Vercel prod).
  const e2eBypass = isE2ERateLimitBypass();

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rl = await rateLimit(`check-verify:${ip}`, 30, 15 * 60 * 1000);
    if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const email = request.nextUrl.searchParams.get("email")?.toLowerCase().trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ phone_verified: false });
  }
  const submittedPhone = digitsOnly(request.nextUrl.searchParams.get("phone"));

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("guests")
    .select("phone_verified, phone")
    .eq("email", email)
    .maybeSingle();

  // The stored verification only counts for the SAME number. When a phone is
  // supplied (the widget always does), require it to match the stored one;
  // a different number → not verified → the OTP step runs for it. When no
  // phone is supplied (legacy/other callers), fall back to the email-only flag.
  const phoneMatches = submittedPhone.length > 0
    ? submittedPhone === digitsOnly(data?.phone)
    : true;

  return NextResponse.json({
    phone_verified: !!data?.phone_verified && phoneMatches,
  });
}
