import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";
import { rateLimit } from "@/lib/rate-limit";

// GET — check MFA status + list factors
export async function GET() {
  try {
    const supabase = await createApiClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: factors } = await supabase.auth.mfa.listFactors();
    const totpFactor = factors?.totp?.[0];

    return NextResponse.json({
      enabled: totpFactor?.status === "verified",
      factorId: totpFactor?.id || null,
    });
  } catch (err) {
    console.error("[api/auth/mfa GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// POST — enroll (generate QR) or verify (complete enrollment) or unenroll
export async function POST(request: NextRequest) {
  // Rate limit: 10 attempts per 15 minutes per IP
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`mfa:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  try {
    const supabase = await createApiClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { action, code, factorId } = body;

    if (action === "enroll") {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Bedly Authenticator",
      });
      if (error) { console.error("[mfa enroll]", error.message); return NextResponse.json({ error: "Could not enroll authenticator" }, { status: 400 }); }
      return NextResponse.json({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
        uri: data.totp.uri,
      });
    }

    if (action === "verify") {
      if (!factorId || !code) {
        return NextResponse.json({ error: "Missing factorId or code" }, { status: 400 });
      }
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) { console.error("[mfa challenge]", challengeError.message); return NextResponse.json({ error: "Could not start verification" }, { status: 400 }); }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code,
      });
      if (verifyError) { console.error("[mfa verify]", verifyError.message); return NextResponse.json({ error: "Invalid code" }, { status: 400 }); }
      return NextResponse.json({ success: true });
    }

    if (action === "unenroll") {
      if (!factorId || !code) {
        return NextResponse.json({ error: "Missing factorId or TOTP code" }, { status: 400 });
      }
      // FINDING-16: require a fresh TOTP challenge before unenrolling to prevent
      // an attacker with a stolen AAL1 session from silently disabling MFA.
      const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeErr) return NextResponse.json({ error: "Internal server error" }, { status: 400 });
      const { error: verifyErr } = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.id, code });
      if (verifyErr) return NextResponse.json({ error: "Invalid TOTP code" }, { status: 403 });
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) { console.error("[mfa unenroll]", error.message); return NextResponse.json({ error: "Could not remove authenticator" }, { status: 400 }); }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("[api/auth/mfa POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
