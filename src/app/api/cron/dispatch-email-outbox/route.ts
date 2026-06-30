import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import { dispatchEmailOutbox } from "@/lib/email/outbox";

/**
 * E-2: retry/catch-up dispatcher for the email outbox. The happy path is sent
 * immediately (best-effort) via after() on the booking request; this cron picks
 * up anything that failed or was missed and retries with backoff.
 */
export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  try {
    const admin = createAdminClient();
    const { sent, processed } = await dispatchEmailOutbox(admin, { limit: 100 });
    return NextResponse.json({ ok: true, sent, processed });
  } catch (err) {
    Sentry.captureException(err, { extra: { context: "cron/dispatch-email-outbox" } });
    console.error("[cron/dispatch-email-outbox]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
