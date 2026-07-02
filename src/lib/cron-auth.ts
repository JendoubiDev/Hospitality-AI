import { NextRequest, NextResponse } from "next/server";

export function requireCronAuth(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  // Vercel secures cron invocations with `Authorization: Bearer $CRON_SECRET`
  // (their documented + only mechanism). A prior version ALSO required
  // `x-vercel-cron === "1"` — a header Vercel does NOT send (it sends
  // `x-vercel-cron-schedule`, the cron expression), so that check 401'd every
  // cron in production from #148 (2026-05-05) until it was removed. Verified in
  // prod on 2026-07-02: authMatches:true, xVercelCron:null. The Bearer secret
  // is the real auth.
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
