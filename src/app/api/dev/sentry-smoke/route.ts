import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { setHostContext } from "@/lib/sentry-context";

/**
 * One-off smoke test for the per-host Sentry → Slack pipeline.
 *
 * Will be deleted right after validation. Guarded to non-production hosts
 * so a stray hit on bedly.io can't pollute the live #pilot-andrea channel.
 *
 * Andrea's owner_user_id is the routing key for #pilot-andrea — this is
 * the most informative test target since Andrea owns 3 properties (the
 * mapping is exercised the most).
 */

const ANDREA_OWNER_ID = "ec7d8d59-0038-475d-a74d-3b36d55c9f04";

export async function GET(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const isProd = host === "bedly.io" || host === "www.bedly.io";
  if (isProd) {
    return NextResponse.json(
      { error: "Smoke test refused on production hostname" },
      { status: 403 }
    );
  }

  setHostContext({ ownerId: ANDREA_OWNER_ID });
  const eventId = Sentry.captureException(
    new Error("[SMOKE TEST] Bedly per-host routing — owner=Andrea — IGNORE")
  );
  const flushed = await Sentry.flush(3000);

  const client = Sentry.getClient();
  const dsn = client?.getDsn();
  const opts = client?.getOptions();

  return NextResponse.json({
    ok: true,
    host,
    routedTo: "andrea",
    diagnostics: {
      eventId,
      flushed,
      sdkInitialized: !!client,
      dsnHost: dsn?.host ?? null,
      dsnPath: dsn?.projectId ?? null,
      enabled: opts?.enabled ?? null,
      environment: opts?.environment ?? null,
      nodeEnv: process.env.NODE_ENV,
      vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV ?? null,
      dsnEnvPresent: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
    },
    note: "Sentry should POST to /api/sentry/webhook within ~30s, which routes to #pilot-andrea",
  });
}
