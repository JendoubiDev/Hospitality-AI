import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { sendOtpSchema } from "@/lib/validations";
import type { SendOtpResponse, CheckEmailResponse } from "@/lib/supabase/types";

const HOUR = 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  const parsed = sendOtpSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { email, fullName, marketingConsent } = parsed.data;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  // Per-IP is the abuse signal (spray attacks). Per-email is looser to avoid
  // locking out real users who genuinely need to resend (wrong address, spam
  // folder, slow delivery, etc.). Supabase enforces its own per-email OTP
  // rate limit on top of this.
  const ipRl = rateLimit(`send-otp:ip:${ip}`, 20, HOUR);
  const emailRl = rateLimit(`send-otp:email:${email}`, 10, HOUR);
  if (!ipRl.success || !emailRl.success) {
    const res: SendOtpResponse = { success: true, otpSent: false, reason: "rate_limited" };
    return NextResponse.json(res);
  }

  // Block the email→OTP path when the account is Google-only so the user
  // doesn't get a never-arriving code. FE redirects to /api/auth/google/start.
  const admin = createAdminClient();
  const { data: checkData } = await admin.rpc("auth_check_email", { p_email: email });
  const check = checkData as CheckEmailResponse | null;
  if (check?.exists && check.authMethod === "google") {
    const res: SendOtpResponse = { success: true, otpSent: false, reason: "google_only_account" };
    return NextResponse.json(res);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      data: {
        ...(fullName ? { full_name: fullName } : {}),
        marketing_consent: marketingConsent ?? false,
        marketing_consent_at: marketingConsent ? new Date().toISOString() : null,
      },
    },
  });

  if (error) {
    // Supabase's internal per-email / per-project OTP rate limits surface as
    // 429s we can't distinguish by code — treat any error as rate-limited
    // rather than leaking whether the email is valid/deliverable.
    console.error("[send-otp] signInWithOtp error:", error);
    const res: SendOtpResponse = { success: true, otpSent: false, reason: "rate_limited" };
    return NextResponse.json(res);
  }

  const res: SendOtpResponse = { success: true, otpSent: true };
  return NextResponse.json(res);
}
