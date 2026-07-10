import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { isInternalEmail } from "@/lib/security/internal-access";
import { rateLimit } from "@/lib/rate-limit";
import { auditLog } from "@/lib/audit-log";

/**
 * POST /api/admin/issue-magic-link
 * Internal-only escape hatch for onboarding support: when a host gets
 * stuck in our app-level OTP rate-limit (Upstash), we mint a magic
 * link directly via Supabase admin API and hand it back so the
 * support operator can give it to the host.
 *
 * The Supabase admin call bypasses our /api/auth/* rate limits because
 * it doesn't go through the user-facing flow — it asks the GoTrue
 * service to generate a one-shot link tied to the email.
 *
 * Auth: requires the caller to be in BEDLY_INTERNAL_EMAILS (same
 * allowlist as /manager/security from #188). The signed-in user must
 * exist in auth.users; non-existent emails return 404 to make it
 * obvious the support operator pasted the wrong address.
 *
 * Body: { email: string }
 * Returns: { link: string }
 */
export async function POST(request: NextRequest) {
  // MFA required: this mints login links for ANY host account — strictly more
  // powerful than subscribe/migrate/account-delete, which all enforce AAL2. A
  // stolen operator session cookie alone must not be enough to impersonate.
  const auth = await requireAuth({ requireMfa: true });
  if (auth.error) return auth.error;
  if (!isInternalEmail(auth.user.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  // B-9 (audit): throttle this impersonation escape hatch — an internal account
  // could otherwise mint unlimited login links. 10 per hour per operator.
  const rl = await rateLimit(`issue-magic-link:${auth.user.id}`, 10, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const admin = createAdminClient();

  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (error) {
    console.error("[admin/issue-magic-link]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const link = data?.properties?.action_link;
  if (!link) {
    return NextResponse.json({ error: "Link generation returned no URL" }, { status: 500 });
  }

  // B-9 (audit): record who issued an impersonation link for whom (the link
  // value is never logged — only the target address, for accountability).
  auditLog({
    action: "admin.issue_magic_link",
    userId: auth.user.id,
    resourceType: "auth_user",
    metadata: { targetEmail: email },
    ip: request.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
  });

  return NextResponse.json({ link });
}
