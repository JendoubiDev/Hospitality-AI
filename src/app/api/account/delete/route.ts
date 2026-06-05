import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { deleteAccount } from "@/lib/account/delete-account";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { user } = auth;
  if (!user.email) {
    return NextResponse.json({ error: "Account has no email" }, { status: 400 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`account-delete:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many attempts" }, { status: 429 });

  const body = (await request.json().catch(() => ({}))) as { code?: string };
  const code = (body.code ?? "").trim();
  if (!code) return NextResponse.json({ error: "Missing code" }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: user.email, token: code, type: "email" });
  if (error || !data.user) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 401 });
  }

  const admin = createAdminClient();
  const result = await deleteAccount(admin, getStripe(), { userId: user.id, email: user.email });

  return NextResponse.json({ ok: true, branch: result.branch });
}
