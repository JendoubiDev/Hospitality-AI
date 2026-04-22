import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { checkEmailSchema } from "@/lib/validations";
import type { CheckEmailResponse } from "@/lib/supabase/types";

const HOUR = 60 * 60 * 1000;
const UNIFORM_NOT_FOUND: CheckEmailResponse = { exists: false };

export async function POST(request: NextRequest) {
  const parsed = checkEmailSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(UNIFORM_NOT_FOUND);
  }
  const { email } = parsed.data;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const ipRl = rateLimit(`check-email:ip:${ip}`, 30, HOUR);
  const emailRl = rateLimit(`check-email:email:${email}`, 5, HOUR);
  if (!ipRl.success || !emailRl.success) {
    return NextResponse.json(UNIFORM_NOT_FOUND);
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("auth_check_email", { p_email: email });

  if (error) {
    console.error("[check-email] rpc error:", error);
    return NextResponse.json(UNIFORM_NOT_FOUND);
  }

  return NextResponse.json(data as CheckEmailResponse);
}
