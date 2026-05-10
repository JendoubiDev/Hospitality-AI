import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { Resend } from "resend";
import * as Sentry from "@sentry/nextjs";
import {
  mapSupabaseActionType,
  type AuthLocale,
} from "@/lib/email/auth-locales";
import { renderAuthEmail } from "@/lib/email/auth-template";

/**
 * Supabase send-email hook. Replaces the built-in mailer so we can render
 * locale-aware HTML (EN/IT/DE/FR) per user instead of one hardcoded template
 * for everyone.
 *
 * Supabase POSTs each outgoing auth email here (Standard Webhooks spec). We:
 *   1. Verify the HMAC signature against SEND_EMAIL_HOOK_SECRET (no fallback,
 *      no soft-fail — an attacker who spoofs this can spam any address).
 *   2. Pick the locale from user.user_metadata.locale (set by /api/auth/send-otp).
 *   3. Render the right template + subject for the email_action_type.
 *   4. Send via Resend ourselves (Supabase's SMTP is bypassed when the hook
 *      returns success).
 *
 * If anything fails, we return 500 so Supabase retries — better to delay a
 * code than silently drop it.
 */

const HOOK_SECRET = process.env.SEND_EMAIL_HOOK_SECRET || "";
const RESEND_KEY = process.env.RESEND_API_KEY || "";
const SENDER = process.env.AUTH_EMAIL_SENDER || "Bedly <noreply@bedly.io>";

interface HookPayload {
  user: {
    id: string;
    email: string;
    user_metadata?: { locale?: string };
  };
  email_data: {
    token: string;
    token_hash: string;
    redirect_to?: string;
    email_action_type: string;
    site_url?: string;
  };
}

function verifySignature(body: string, headers: Headers): boolean {
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sig = headers.get("webhook-signature");
  if (!id || !ts || !sig || !HOOK_SECRET) return false;

  // Reject stale signatures (>5 min) to prevent replay
  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) {
    return false;
  }

  // Standard Webhooks: secret is `whsec_<base64>` — decode the base64 part.
  const secretRaw = HOOK_SECRET.replace(/^whsec_/, "");
  const secretBuf = Buffer.from(secretRaw, "base64");
  const signedContent = `${id}.${ts}.${body}`;
  const expected = createHmac("sha256", secretBuf)
    .update(signedContent)
    .digest("base64");

  // Header may contain multiple signatures space-separated (v1,sig1 v1,sig2)
  // — accept if any matches in constant time.
  return sig.split(" ").some((entry) => {
    const [version, value] = entry.split(",");
    if (version !== "v1" || !value) return false;
    const got = Buffer.from(value, "base64");
    const exp = Buffer.from(expected, "base64");
    if (got.length !== exp.length) return false;
    return timingSafeEqual(got, exp);
  });
}

export async function POST(request: NextRequest) {
  if (!HOOK_SECRET || !RESEND_KEY) {
    console.error("[email-hook] missing SEND_EMAIL_HOOK_SECRET or RESEND_API_KEY");
    return NextResponse.json({ error: "Hook not configured" }, { status: 500 });
  }

  const body = await request.text();
  if (!verifySignature(body, request.headers)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: HookPayload;
  try {
    payload = JSON.parse(body) as HookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const user = payload.user;
  const data = payload.email_data;
  if (!user?.email || !data?.token || !data?.email_action_type) {
    return NextResponse.json({ error: "Malformed payload" }, { status: 400 });
  }

  const locale = (user.user_metadata?.locale ?? "en") as AuthLocale;
  const type = mapSupabaseActionType(data.email_action_type);
  const { subject, html, locale: usedLocale } = renderAuthEmail({
    type,
    locale,
    token: data.token,
  });

  try {
    const resend = new Resend(RESEND_KEY);
    const result = await resend.emails.send({
      from: SENDER,
      to: user.email,
      subject,
      html,
    });
    if (result.error) {
      Sentry.captureException(result.error, {
        extra: { context: "email-hook send", type, locale: usedLocale, email: user.email },
      });
      console.error("[email-hook] resend send error:", result.error);
      return NextResponse.json({ error: "Send failed" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    Sentry.captureException(err, {
      extra: { context: "email-hook exception", type, locale: usedLocale },
    });
    console.error("[email-hook] exception:", err);
    return NextResponse.json({ error: "Send exception" }, { status: 500 });
  }
}
