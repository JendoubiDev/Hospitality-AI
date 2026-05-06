import { NextRequest, NextResponse } from "next/server";
import { getTwilio, getVerifyServiceSid } from "@/lib/twilio";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Verify the OTP code the guest entered. On success, mark the guest as
 * phone_verified (creates the row by email if it doesn't exist yet).
 */

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`otp-check:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const body = await request.json();
  const phone = (body.phone as string | undefined)?.trim();
  const code = (body.code as string | undefined)?.trim();
  const email = (body.email as string | undefined)?.trim().toLowerCase();
  if (!phone || !code || !email) {
    return NextResponse.json({ error: "Missing phone, code, or email" }, { status: 400 });
  }
  if (!/^\d{4,8}$/.test(code)) {
    return NextResponse.json({ error: "Invalid code format" }, { status: 400 });
  }

  const twilio = getTwilio();
  const serviceSid = getVerifyServiceSid();

  let approved = false;
  if (!twilio || !serviceSid) {
    if (process.env.NODE_ENV === "production") {
      console.error("[verify/phone/check] CRITICAL: Twilio env vars missing in production — rejecting all codes");
      return NextResponse.json({ error: "Phone verification unavailable" }, { status: 503 });
    }
    approved = code === "000000"; // dev/test only
  } else {
    try {
      const cleaned = phone.replace(/[\s()-]/g, "");
      const e164 = cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
      const result = await twilio.verify.v2
        .services(serviceSid)
        .verificationChecks.create({ to: e164, code });
      approved = result.status === "approved";
    } catch (err) {
      const e = err as { code?: number; message?: string };
      console.error("[verify/phone/check]", e.code, e.message);
      // Twilio returns 404 for invalid/expired codes — surface a friendly error
      return NextResponse.json({ error: "Invalid or expired code" }, { status: 400 });
    }
  }

  if (!approved) return NextResponse.json({ error: "Invalid code" }, { status: 400 });

  // Mark the guest as phone_verified. The guest may not exist yet (the OTP step
  // happens before booking creation) — in that case we just return success and
  // the verification will be carried by the form state until the booking insert.
  const supabase = createAdminClient();
  await supabase
    .from("guests")
    .update({ phone, phone_verified: true, phone_verified_at: new Date().toISOString() })
    .eq("email", email);

  return NextResponse.json({ success: true });
}
