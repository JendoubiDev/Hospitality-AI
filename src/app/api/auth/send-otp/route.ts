import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { sendOtpSchema } from "@/lib/validations";
import type { SendOtpResponse, CheckEmailResponse } from "@/lib/supabase/types";
import { isInternalEmail } from "@/lib/security/internal-access";

const HOUR = 60 * 60 * 1000;

// Env-configurable so staging can loosen limits during demo / pre-launch
// iteration without touching production. Supabase enforces its own per-email
// OTP ceiling on top of ours regardless.
const OTP_IP_LIMIT = Number(process.env.OTP_IP_LIMIT_PER_HOUR) || 30;
const OTP_EMAIL_LIMIT = Number(process.env.OTP_EMAIL_LIMIT_PER_HOUR) || 15;

export async function POST(request: NextRequest) {
  const parsed = sendOtpSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { email, fullName, marketingConsent, termsAccepted, locale } = parsed.data;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  // Bypass rate-limits for internal staff emails — Bedly devs/QA hit these
  // ceilings during normal test cycles. Spoofing risk is nil: signInWithOtp
  // only mails the real address, so a forged staff email gets no benefit.
  if (!isInternalEmail(email)) {
    // Per-IP is the abuse signal (spray attacks). Per-email is looser to avoid
    // locking out real users who genuinely need to resend (wrong address, spam
    // folder, slow delivery, etc.).
    const ipRl = await rateLimit(`send-otp:ip:${ip}`, OTP_IP_LIMIT, HOUR);
    const emailRl = await rateLimit(`send-otp:email:${email}`, OTP_EMAIL_LIMIT, HOUR);
    if (!ipRl.success || !emailRl.success) {
      const res: SendOtpResponse = { success: true, otpSent: false, reason: "rate_limited" };
      return NextResponse.json(res);
    }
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
        // M-22: GDPR Art.7(1) — record when the user accepted the Terms of Service.
        // Stamped in user_metadata so it's immutable from the client.
        terms_accepted: termsAccepted ?? false,
        terms_accepted_at: termsAccepted ? new Date().toISOString() : null,
        locale: locale ?? "en",
      },
    },
  });

  if (error) {
    // Supabase's internal per-email / per-project OTP rate limits surface as
    // 429s we can't distinguish by code — treat any error as rate-limited
    // rather than leaking whether the email is valid/deliverable.
    // Sentry captures the real error so ops can diagnose SMTP / rate-limit issues.
    Sentry.captureException(error, { extra: { context: "send-otp", emailDomain: email.split("@")[1] } });
    console.error("[send-otp] signInWithOtp error:", { code: (error as { code?: string }).code, status: (error as { status?: number }).status });
    const res: SendOtpResponse = { success: true, otpSent: false, reason: "rate_limited" };
    return NextResponse.json(res);
  }

  const res: SendOtpResponse = { success: true, otpSent: true };
  return NextResponse.json(res);
}
