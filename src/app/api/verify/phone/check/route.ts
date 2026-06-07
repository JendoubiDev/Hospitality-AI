import { NextRequest, NextResponse } from "next/server";
import { getTwilio, getVerifyServiceSid } from "@/lib/twilio";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Verify the OTP code the guest entered. On success, mark the guest as
 * phone_verified — UPDATEing the existing guests row (keyed on the
 * lowercased email) or INSERTing a fresh row when the guest has never
 * booked before (the OTP runs ahead of booking creation, so first-time
 * guests have no row yet). This is load-bearing: the unpaid-booking gate
 * in submitBooking reads guests.phone_verified server-side, so the flag
 * must be persisted here rather than carried in client form state.
 */

export async function POST(request: NextRequest) {
  // E2E bypass — mirrors the send route. Opt-in env, double-locked against
  // Vercel production; the limit stays enforced in every real environment.
  const e2eBypass =
    process.env.E2E_OTP_BYPASS === "true" && process.env.VERCEL_ENV !== "production";

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rl = await rateLimit(`otp-check:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json();
  const phone = (body.phone as string | undefined)?.trim();
  const code = (body.code as string | undefined)?.trim();
  const email = (body.email as string | undefined)?.trim().toLowerCase();
  // Optional — used only to satisfy the NOT NULL name column when we have to
  // INSERT a first-time guest's row. No validation failure if missing.
  const name = (body.name as string | undefined)?.trim();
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
    if (!e2eBypass) {
      console.error("[verify/phone/check] CRITICAL: Twilio env vars missing — rejecting all codes");
      return NextResponse.json({ error: "Phone verification unavailable" }, { status: 503 });
    }
    approved = code === "000000"; // E2E/dev bypass only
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

  // Mark the guest as phone_verified. First-time guests have no row yet (the
  // OTP runs before booking creation), so create one — the unpaid-booking
  // gate in submitBooking reads this flag server-side and must find it.
  // findOrCreateGuest updates name/phone and bumps visits at booking time.
  const supabase = createAdminClient();
  const verifiedAt = new Date().toISOString();
  const { data: updated } = await supabase
    .from("guests")
    .update({ phone, phone_verified: true, phone_verified_at: verifiedAt })
    .eq("email", email)
    .select("id");
  if (!updated || updated.length === 0) {
    const { error: insertErr } = await supabase.from("guests").insert({
      email,
      name: name || "",
      phone,
      visits_count: 0,
      phone_verified: true,
      phone_verified_at: verifiedAt,
    });
    // 23505 = unique race (another request created the row between our
    // update and insert) — re-run the update so the flag lands either way.
    if (insertErr) {
      if (insertErr.code === "23505") {
        await supabase
          .from("guests")
          .update({ phone, phone_verified: true, phone_verified_at: verifiedAt })
          .eq("email", email);
      } else {
        console.error("[verify/phone/check] guest insert failed:", insertErr);
      }
    }
  }

  return NextResponse.json({ success: true });
}
