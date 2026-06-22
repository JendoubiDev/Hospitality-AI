import { NextRequest, NextResponse } from "next/server";
import { getTwilio, getVerifyServiceSid } from "@/lib/twilio";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";
import { toSafeError } from "@/lib/api-error";

/**
 * Send an SMS OTP code to the guest's phone via Twilio Verify.
 * Public endpoint — rate-limited per IP (3 per 15 min) and per phone (3 per 15 min).
 */

export async function POST(request: NextRequest) {
  // E2E bypass: the suite drives many OTP sends from a single IP in one run;
  // the 5/IP + 3/phone in-memory limits would 429 mid-suite. Same guard-rail
  // as the Twilio bypass below — opt-in env, double-locked against Vercel
  // production — so the limits stay fully enforced in every real environment.
  const e2eBypass = isE2ERateLimitBypass();

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rlIp = await rateLimit(`otp-send-ip:${ip}`, 5, 15 * 60 * 1000);
    if (!rlIp.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json();
  const phone = (body.phone as string | undefined)?.trim();
  if (!phone) return NextResponse.json({ error: "Missing phone" }, { status: 400 });

  // E.164-ish — Twilio enforces real validation
  if (!/^\+?[\d\s()-]{8,20}$/.test(phone)) {
    return NextResponse.json({ error: "Invalid phone format" }, { status: 400 });
  }

  if (!e2eBypass) {
    const rlPhone = await rateLimit(`otp-send-phone:${phone.replace(/\s+/g, "")}`, 3, 15 * 60 * 1000);
    if (!rlPhone.success) return NextResponse.json({ error: "Too many requests for this number" }, { status: 429 });
  }

  const twilio = getTwilio();
  const serviceSid = getVerifyServiceSid();
  if (!twilio || !serviceSid) {
    if (!e2eBypass) {
      console.error("[verify/phone/send] CRITICAL: Twilio env vars missing — phone verification disabled");
      return NextResponse.json({ error: "Phone verification unavailable" }, { status: 503 });
    }
    // E2E/dev bypass: pretend the SMS was sent. Check route accepts code 000000.
    return NextResponse.json({ success: true, dev_mode: true });
  }

  try {
    // Twilio requires E.164 format with no whitespace.
    const cleaned = phone.replace(/[\s()-]/g, "");
    const e164 = cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
    await twilio.verify.v2
      .services(serviceSid)
      .verifications.create({ to: e164, channel: "sms" });
    return NextResponse.json({ success: true });
  } catch (err) {
    const e = err as { code?: number; message?: string };
    console.error("[verify/phone/send]", e.code, e.message);
    return NextResponse.json(
      { error: toSafeError(err, "Failed to send code") },
      { status: 500 }
    );
  }
}
