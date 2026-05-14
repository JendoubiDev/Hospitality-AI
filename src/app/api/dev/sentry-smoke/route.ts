import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { setHostContext } from "@/lib/sentry-context";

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
  // Unique suffix forces a new Sentry issue per call (so issue.created
  // webhook fires every time, not just on the first call). Without this
  // Sentry de-dupes to the same issue group and only the first event of
  // the group triggers the webhook.
  const nonce = Math.random().toString(36).slice(2, 10);
  const eventId = Sentry.captureException(
    new Error(`[SMOKE TEST ${nonce}] Bedly per-host routing — owner=Andrea — IGNORE`)
  );
  const flushed = await Sentry.flush(3000);

  const client = Sentry.getClient();
  const dsn = client?.getDsn();

  return NextResponse.json({
    ok: true,
    host,
    routedTo: "andrea",
    diagnostics: {
      eventId,
      flushed,
      sdkInitialized: !!client,
      dsnHost: dsn?.host ?? null,
      enabled: client?.getOptions()?.enabled ?? null,
      environment: client?.getOptions()?.environment ?? null,
    },
  });
}
