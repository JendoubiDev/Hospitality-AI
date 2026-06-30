import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";

// Persistent sales-demo login. See migration 068 for the why.
// Staging-only by host check — production refuses to even acknowledge the
// route exists, so a leaked code can't be used against bedly.io.

const DEMO_LOGIN_SCHEMA = z.object({
  email: z.string().email().max(255),
  code: z.string().regex(/^\d{6}$/),
});

const FIFTEEN_MIN = 15 * 60 * 1000;

function isStagingHost(host: string | null): boolean {
  if (!host) return false;
  return (
    host === "staging.bedly.io" ||
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    // Vercel preview URLs for the staging branch end in .vercel.app
    host.endsWith(".vercel.app")
  );
}

export async function POST(request: NextRequest) {
  // A-4 (audit): production deployments are also served on
  // <project>-<hash>.vercel.app aliases, which isStagingHost() matches via the
  // ".vercel.app" suffix — so this session-minting route was reachable on prod.
  // Gate hard on the deployment env (mirrors the E2E-bypass gate) so it can only
  // ever run on non-production deployments, regardless of host.
  if (process.env.VERCEL_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const host = request.headers.get("host");
  if (!isStagingHost(host)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // The E2E auth-setup project hits this route once per run (and CI retries
  // it), so the 5/15min cap would exhaust across runs. Mirror the guest-doc
  // routes: skip the limit only when the double-locked E2E bypass is active
  // (E2E_OTP_BYPASS=true AND non-production VERCEL_ENV). Inert on prod.
  if (!isE2ERateLimitBypass()) {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = await rateLimit(`demo-login:${ip}`, 5, FIFTEEN_MIN);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many attempts. Try again later." },
        { status: 429 },
      );
    }
  }

  const parsed = DEMO_LOGIN_SCHEMA.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const code = parsed.data.code;

  const admin = createAdminClient();

  // Look up the (email, code) pair. Service-role bypasses RLS so we can
  // read demo_access_codes directly.
  const { data: row, error: lookupErr } = await admin
    .from("demo_access_codes")
    .select("id, auth_user_id")
    .eq("email", email)
    .eq("code", code)
    .maybeSingle();

  if (lookupErr) {
    console.error("[demo-login] lookup failed:", lookupErr);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
  if (!row) {
    // Don't disclose whether email exists — generic invalid response.
    return NextResponse.json(
      { error: "Invalid email or code" },
      { status: 401 },
    );
  }

  // Mint a fresh single-use OTP via Supabase admin, then immediately
  // consume it server-side via the SSR client. This sets sb-* session
  // cookies on the response (~30 day refresh token TTL) without ever
  // sending the OTP via email or exposing the underlying password.
  const otpRes = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/generate_link`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ type: "magiclink", email }),
    },
  );

  if (!otpRes.ok) {
    console.error("[demo-login] generate_link failed:", await otpRes.text());
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
  const otpJson = await otpRes.json();
  const otp = otpJson?.email_otp as string | undefined;
  if (!otp) {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  const supabase = await createClient();
  const { error: verifyErr } = await supabase.auth.verifyOtp({
    email,
    token: otp,
    type: "email",
  });

  if (verifyErr) {
    console.error("[demo-login] verifyOtp failed:", verifyErr);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  // Bookkeeping — last_used_at is informational, not security-critical.
  await admin
    .from("demo_access_codes")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", row.id);

  return NextResponse.json({ ok: true });
}
