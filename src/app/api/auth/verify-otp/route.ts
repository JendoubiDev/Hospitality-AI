import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { verifyOtpSchema } from "@/lib/validations";
import type { VerifyOtpResponse } from "@/lib/supabase/types";

const HOUR = 60 * 60 * 1000;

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
  // First-ever verify: Supabase stamps created_at and last_sign_in_at to the
  // same instant. Returning users always have last_sign_in_at > created_at.
  const isNewUser = Boolean(
    user.created_at && user.last_sign_in_at && user.created_at === user.last_sign_in_at
  );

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

  const res: VerifyOtpResponse = { success: true, userId: user.id, isNewUser };
  return NextResponse.json(res);
}
