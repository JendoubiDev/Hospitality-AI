import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clearFailureRecord, isLockedOut, rateLimitFailClosed, recordFailureAndMaybeLock } from "@/lib/rate-limit";
import { verifyOtpSchema } from "@/lib/validations";
import { sendWelcomeEmail } from "@/lib/email/welcome";
import type { VerifyOtpResponse } from "@/lib/supabase/types";

const HOUR = 60 * 60 * 1000;
const OTP_FAILURE_WINDOW = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const parsed = verifyOtpSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { email, code, fullName } = parsed.data;

  // B-5 (audit): fail CLOSED on a Redis outage — this is the primary
  // brute-force throttle on OTP verification (auth-sensitive), so degrading
  // to per-instance in-memory counting would be equivalent to no limit at
  // all across Vercel's fleet.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const ipRl = await rateLimitFailClosed(`verify-otp:ip:${ip}`, 30, HOUR);
  const emailRl = await rateLimitFailClosed(`verify-otp:email:${email}`, 5, HOUR);
  if (!ipRl.success || !emailRl.success) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const lockKey = `verify-otp:${email.toLowerCase()}`;
  if (await isLockedOut(lockKey)) {
    return NextResponse.json({ error: "Too many failed attempts. Try again later." }, { status: 429 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: code,
    type: "email",
  });

  if (error || !data.user) {
    const locked = await recordFailureAndMaybeLock(
      lockKey,
      3,
      OTP_FAILURE_WINDOW,
      OTP_FAILURE_WINDOW
    );
    if (locked) {
      return NextResponse.json({ error: "Too many failed attempts. Try again later." }, { status: 429 });
    }
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 400 });
  }

  await clearFailureRecord(lockKey);

  const user = data.user;

  // Source of truth for "has this user been welcomed yet?" is app_metadata,
  // not a timing heuristic. send-otp calls signInWithOtp with
  // options.data.full_name on first signup, which creates auth.users AND
  // stamps user_metadata.full_name at send time — so by the time verifyOtp
  // returns, created_at is already minutes old and full_name is set. The
  // previous 2s-delta + full_name-presence check therefore always returned
  // false, blocking the welcome email for every real user.
  //
  // app_metadata is admin-only-writable, so a client can't spoof it to
  // re-trigger welcomes. We stamp AFTER a successful send, which means a
  // Resend outage naturally retries on the next verify.
  const isNewUser = !user.app_metadata?.welcomed_at;

  const admin = createAdminClient();

  // Defensive back-fill for pre-v2 users who somehow have no full_name on
  // their metadata (v2 send-otp always stamps it). No-op for normal signups.
  if (isNewUser && fullName && !user.user_metadata?.full_name) {
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...(user.user_metadata || {}),
        full_name: fullName,
      },
    });
  }

  if (isNewUser && user.email) {
    try {
      await sendWelcomeEmail({
        email: user.email,
        fullName,
        language: user.user_metadata?.locale as string | undefined,
      });
      await admin.auth.admin.updateUserById(user.id, {
        app_metadata: {
          ...(user.app_metadata || {}),
          welcomed_at: new Date().toISOString(),
        },
      });
    } catch (err) {
      console.error("[verify-otp] welcome email failed:", err);
    }
  }

  const res: VerifyOtpResponse = { success: true, userId: user.id, isNewUser };
  return NextResponse.json(res);
}
