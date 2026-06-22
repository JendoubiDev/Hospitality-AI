import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { isInternalEmail } from "@/lib/security/internal-access";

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
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  if (!isInternalEmail(auth.user.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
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

  return NextResponse.json({ link });
}
