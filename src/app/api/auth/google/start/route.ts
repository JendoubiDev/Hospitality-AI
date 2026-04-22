import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectTarget } from "@/lib/auth/redirect";

export async function GET(request: NextRequest) {
  const target = safeRedirectTarget(request.nextUrl.searchParams.get("redirect"));
  const origin = request.nextUrl.origin;
  const callback = `${origin}/api/auth/callback?redirect=${encodeURIComponent(target)}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callback,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error || !data.url) {
    return NextResponse.redirect(new URL("/login?error=oauth_start_failed", origin));
  }

  return NextResponse.redirect(data.url);
}
