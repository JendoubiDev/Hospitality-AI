import { NextRequest, NextResponse } from "next/server";

/** Read-only smoke probe: echoes the base URL email templates will use.
 *  Exists because staging once shipped emails with production links
 *  (NEXT_PUBLIC_SITE_URL missing on the Preview env, 2026-06-06).
 *  Hard-disabled in production; requires the smoke secret elsewhere. */
export async function GET(request: NextRequest) {
  if (process.env.VERCEL_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const secret = process.env.SMOKE_SECRET;
  if (!secret || request.headers.get("x-smoke-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    base_url: process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io",
  });
}
