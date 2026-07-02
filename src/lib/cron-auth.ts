import { NextRequest, NextResponse } from "next/server";

export function requireCronAuth(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  // TEMP DIAGNOSTIC (cron 401 incident 2026-07-02): log the SHAPE of the auth
  // inputs — never the secret. Confirms the fix (authMatches:true → 200) and
  // captures the REAL Vercel cron header for a possible future defense check.
  // Remove in a follow-up once green.
  console.log(
    "[cron-auth-diag] " +
      JSON.stringify({
        path: request.nextUrl.pathname,
        secretSet: Boolean(secret),
        hasAuthHeader: Boolean(authHeader),
        authScheme: authHeader ? authHeader.split(" ")[0] : null,
        authMatches: Boolean(secret) && authHeader === `Bearer ${secret}`,
        xVercelCron: request.headers.get("x-vercel-cron"),
        xVercelCronSchedule: request.headers.get("x-vercel-cron-schedule"),
      }),
  );

  // Vercel secures cron invocations with `Authorization: Bearer $CRON_SECRET`
  // (their documented + only mechanism). The previous code ALSO required
  // `x-vercel-cron === "1"` — a header Vercel does NOT send (it sends
  // `x-vercel-cron-schedule`), so that check 401'd every cron in production
  // since #148 (2026-05-05). Removed: the Bearer secret is the real auth.
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
