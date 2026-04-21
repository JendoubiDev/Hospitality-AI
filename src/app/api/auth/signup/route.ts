import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { resend } from "@/lib/email/resend";
import { safeFromName } from "@/lib/email/sanitize-from";

/**
 * Server-side signup. Creates the Supabase auth user pre-confirmed (so the
 * guest can sign in immediately without waiting for a confirmation email that
 * the Supabase default SMTP often drops) and starts a session right away.
 * Welcome email is delivered via Resend, which we already use for bookings.
 */

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = rateLimit(`signup:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const body = await request.json();
  const email = (body.email as string | undefined)?.trim().toLowerCase();
  const password = body.password as string | undefined;
  const name = (body.name as string | undefined)?.trim();
  const termsAccepted = body.termsAccepted === true;
  const marketingConsent = body.marketingConsent === true;

  if (!email || !password || !name) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }
  if (!termsAccepted) {
    return NextResponse.json({ error: "You must accept the terms" }, { status: 400 });
  }

  // Per-email rate limit bounds the account-enumeration oracle created by the
  // 409 "already exists" response below. 3 probes / hour / email means an
  // attacker with many IPs still can't bulk-check a list against our DB.
  const emailRl = rateLimit(`signup:email:${email}`, 3, 60 * 60 * 1000);
  if (!emailRl.success) {
    return NextResponse.json({ error: "Too many signup attempts for this email. Try again later." }, { status: 429 });
  }

  const admin = createAdminClient();

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: name,
      terms_accepted_at: new Date().toISOString(),
      marketing_consent: marketingConsent,
      marketing_consent_at: marketingConsent ? new Date().toISOString() : null,
    },
  });

  if (createErr || !created?.user) {
    const msg = createErr?.message || "Signup failed";
    if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exists")) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // Start a session immediately so the user is logged in when they land on /setup.
  const supabase = await createClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
  if (signInErr) {
    return NextResponse.json(
      { error: "Account created but sign-in failed. Try logging in manually." },
      { status: 500 }
    );
  }

  // Confirm the session actually landed on the cookie jar before telling the
  // client to navigate — otherwise /setup fires auth.getUser() against an
  // empty cookie and the API returns 401 silently.
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    return NextResponse.json(
      { error: "Session could not be established. Please log in manually." },
      { status: 500 }
    );
  }

  // Welcome email via Resend. Awaited (with a short timeout) so failures
  // surface in Vercel logs with a response code + message — fire-and-forget
  // was swallowing "domain not verified" / "invalid API key" errors.
  if (resend) {
    const from = safeFromName("Bedly");
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
    try {
      const res = await Promise.race([
        resend.emails.send({
          from: `${from} <welcome@bedly.io>`,
          to: email,
          subject: "Welcome to Bedly — your account is ready",
          html: `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;margin:0 auto;padding:40px 20px;color:#1a1a1a">
            <h1 style="font-size:22px;margin:0 0 12px">Welcome to Bedly, ${name.split(" ")[0]}!</h1>
            <p style="line-height:1.6;color:#444">Your account is ready. You're signed in — next step is setting up your property.</p>
            <a href="${baseUrl}/setup" style="display:inline-block;background:#ED2F2E;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:12px">Complete property setup</a>
            <p style="font-size:12px;color:#999;margin-top:32px;border-top:1px solid #eee;padding-top:16px">
              Need help? Reply to this email or reach us at support@bedly.io.
            </p>
          </div>
        `,
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("resend timeout")), 5000)),
      ]);
      if ((res as { error?: unknown })?.error) {
        console.error("[signup] welcome email rejected:", (res as { error: unknown }).error);
      } else {
        console.log("[signup] welcome email sent to", email);
      }
    } catch (err) {
      console.error("[signup] welcome email failed:", err);
    }
  } else {
    console.warn("[signup] skipped welcome email — resend client is null");
  }

  return NextResponse.json({ success: true, userId: created.user.id, sessionReady: true });
}
