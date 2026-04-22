import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectTarget } from "@/lib/auth/redirect";

/**
 * OAuth / magic-link return point. Supabase redirects here after the provider
 * consents (Google) or the user clicks a confirmation link. We exchange the
 * PKCE code for a session (cookies land on this response) and route the user
 * to /setup or /manager/home depending on whether they have a property.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const desired = safeRedirectTarget(request.nextUrl.searchParams.get("redirect"));
  const origin = request.nextUrl.origin;

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=oauth_missing_code", origin));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    return NextResponse.redirect(new URL("/login?error=oauth_exchange_failed", origin));
  }

  const userId = data.session.user.id;
  const { count } = await supabase
    .from("properties")
    .select("id", { count: "exact", head: true })
    .eq("owner_user_id", userId);

  const hasProperty = (count ?? 0) > 0;
  const target = hasProperty ? desired : "/setup";

  const response = NextResponse.redirect(new URL(target, origin));
  if (hasProperty) {
    response.cookies.set("bedly_has_prop", "1", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return response;
}
