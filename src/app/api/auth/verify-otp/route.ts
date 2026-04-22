import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { verifyOtpSchema } from "@/lib/validations";
import { sendWelcomeEmail } from "@/lib/email/welcome";
import type { VerifyOtpResponse } from "@/lib/supabase/types";

const HOUR = 60 * 60 * 1000;

// Supabase stamps created_at and last_sign_in_at to the same instant on the
// very first verify. Returning users always have last_sign_in_at > created_at.
// Use a 2s tolerance in case Supabase ever drifts microseconds, and fall back
// to metadata presence (full_name is only set on first verify).
function isFirstVerify(user: {
  created_at?: string;
  last_sign_in_at?: string;
  user_metadata?: Record<string, unknown>;
}): boolean {
  if (user.user_metadata?.full_name) return false;
  if (!user.created_at || !user.last_sign_in_at) return true;
  const delta = Math.abs(
    new Date(user.last_sign_in_at).getTime() - new Date(user.created_at).getTime()
  );
  return delta < 2000;
}

export async function POST(request: NextRequest) {
  const parsed = verifyOtpSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { email, code, fullName } = parsed.data;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const ipRl = rateLimit(`verify-otp:ip:${ip}`, 30, HOUR);
  const emailRl = rateLimit(`verify-otp:email:${email}`, 10, HOUR);
  if (!ipRl.success || !emailRl.success) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: code,
    type: "email",
  });

  if (error || !data.user) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 400 });
  }

  const user = data.user;
  const isNewUser = isFirstVerify(user);

  // Only stamp full_name on the very first verify. Returning users keep the
  // name they already have — this endpoint must not be a profile-edit surface.
  if (isNewUser && fullName && !user.user_metadata?.full_name) {
    const admin = createAdminClient();
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...(user.user_metadata || {}),
        full_name: fullName,
      },
    });
  }

  // Fire welcome email on first verify. Non-blocking: a Resend outage must
  // never prevent the user from signing in.
  if (isNewUser && user.email) {
    try {
      await sendWelcomeEmail({ email: user.email, fullName });
    } catch (err) {
      console.error("[verify-otp] welcome email failed:", err);
    }
  }

  const res: VerifyOtpResponse = { success: true, userId: user.id, isNewUser };
  return NextResponse.json(res);
}
