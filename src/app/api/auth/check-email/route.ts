import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { checkEmailSchema } from "@/lib/validations";
import type { CheckEmailResponse } from "@/lib/supabase/types";
import { isInternalEmail } from "@/lib/security/internal-access";

const HOUR = 60 * 60 * 1000;
const UNIFORM_NOT_FOUND: CheckEmailResponse = { exists: false };

// Env-configurable so staging can loosen limits during demo / pre-launch
// iteration without touching production. The per-IP bucket is the real
// enumeration defence; the per-email one is a weak deterrent against
// repeated probing of the same address and defaulted generously so real
// users mistyping their email a few times don't get forced onto /login/name
// (uniform not-found triggers the new-user branch in the FE).
const CHECK_EMAIL_IP_LIMIT = Number(process.env.CHECK_EMAIL_IP_LIMIT_PER_HOUR) || 60;
const CHECK_EMAIL_EMAIL_LIMIT = Number(process.env.CHECK_EMAIL_EMAIL_LIMIT_PER_HOUR) || 30;

export async function POST(request: NextRequest) {
  const parsed = checkEmailSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(UNIFORM_NOT_FOUND);
  }
  const { email } = parsed.data;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  // Bypass for internal staff (see send-otp route for rationale).
  if (!isInternalEmail(email)) {
    const ipRl = await rateLimit(`check-email:ip:${ip}`, CHECK_EMAIL_IP_LIMIT, HOUR);
    const emailRl = await rateLimit(`check-email:email:${email}`, CHECK_EMAIL_EMAIL_LIMIT, HOUR);
    if (!ipRl.success || !emailRl.success) {
      return NextResponse.json(UNIFORM_NOT_FOUND);
    }
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("auth_check_email", { p_email: email });

  if (error) {
    console.error("[check-email] rpc error:", error);
    return NextResponse.json(UNIFORM_NOT_FOUND);
  }

  return NextResponse.json(data as CheckEmailResponse);
}
