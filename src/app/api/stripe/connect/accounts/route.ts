import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadHostAccounts } from "@/lib/stripe/connect-accounts";

export async function GET(_request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const admin = createAdminClient();
    const accounts = await loadHostAccounts(admin, auth.user.id);
    return NextResponse.json({ accounts });
  } catch (err) {
    console.error("[api/stripe/connect/accounts GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
