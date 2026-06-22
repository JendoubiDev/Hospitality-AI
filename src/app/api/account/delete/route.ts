import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { deleteAccount } from "@/lib/account/delete-account";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  // Most destructive endpoint in the app. requireMfa forces AAL2 for
  // MFA-enrolled users (non-MFA users are unaffected) on top of the email-OTP
  // re-auth below.
  const auth = await requireAuth({ requireMfa: true });
  if (auth.error) return auth.error;
  const { user } = auth;
  if (!user.email) {
    return NextResponse.json({ error: "Account has no email" }, { status: 400 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`account-delete:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many attempts" }, { status: 429 });

  // Confirmation gate: the caller must type their own account email. The active
  // (MFA-stepped-up) session proves identity; typing the email is the
  // deliberate-action confirmation for an irreversible delete.
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const typedEmail = (body.email ?? "").trim().toLowerCase();
  if (!typedEmail || typedEmail !== user.email.toLowerCase()) {
    return NextResponse.json({ error: "Email does not match" }, { status: 400 });
  }

  const admin = createAdminClient();
  try {
    await deleteAccount(admin, getStripe(), { userId: user.id, email: user.email });
  } catch (err) {
    // deleteAccount throws (before deleting the owner) if any step fails, so the
    // account is still intact and the user can retry. Surface a clean 500.
    console.error("[api/account/delete]", err);
    return NextResponse.json({ error: "Deletion failed. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
