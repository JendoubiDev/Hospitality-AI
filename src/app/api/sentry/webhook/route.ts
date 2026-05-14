import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { notifySlack, notifySlackForHost } from "@/lib/slack";

/**
 * Sentry → Slack pipeline for the pilot. Sentry POSTs here when an alert
 * rule fires (configured in Sentry UI: Settings → Alerts → New Alert →
 * Action "Send a notification to a custom webhook"). We:
 *
 *   1. Verify HMAC-SHA256 against SENTRY_WEBHOOK_SECRET (the Client Secret
 *      from the Custom Integration). Constant-time compare.
 *   2. Drop anything below `error` so warnings don't spam pilot channels.
 *   3. Read `owner_id` / `property_id` tags from the latest event and route
 *      to that host's dedicated channel via `notifySlackForHost`. Falls back
 *      to the default `SLACK_WEBHOOK_URL` when the issue isn't host-scoped
 *      (e.g. cron failures, unauthenticated marketing-site errors).
 *   4. Format a tight Slack line with project/env/title + permalink.
 *
 * Routing requires the request handler to call `Sentry.setTag("owner_id", ...)`
 * (and optionally "property_id") before the error is captured — see
 * `src/lib/sentry-context.ts` for the helper.
 */

const SECRET = process.env.SENTRY_WEBHOOK_SECRET || "";

type SentryTag = [string, string];

type SentryHookPayload = {
  action?: string;
  data?: {
    issue?: {
      id?: string;
      title?: string;
      level?: string;
      culprit?: string;
      permalink?: string;
      project?: { slug?: string; name?: string };
      metadata?: { value?: string; type?: string };
      // Custom Integration `issue.created` webhooks include the user-set
      // tags directly on the issue object (NOT under data.event). Internal
      // Integration payloads vary by event type, so we look in both places.
      tags?: SentryTag[];
    };
    event?: {
      environment?: string;
      release?: string;
      tags?: SentryTag[];
    };
  };
};

function tagValue(tags: SentryTag[] | undefined, key: string): string | null {
  if (!tags) return null;
  const found = tags.find(([k]) => k === key);
  return found ? found[1] : null;
}

function verifySignature(body: string, header: string | null): boolean {
  if (!header || !SECRET) return false;
  const expected = createHmac("sha256", SECRET).update(body, "utf8").digest("hex");
  const got = Buffer.from(header, "hex");
  const exp = Buffer.from(expected, "hex");
  if (got.length !== exp.length) return false;
  return timingSafeEqual(got, exp);
}

const LEVEL_PRIORITY: Record<string, number> = {
  debug: 0,
  info: 1,
  warning: 2,
  error: 3,
  fatal: 4,
};

const MIN_LEVEL = Number(process.env.SENTRY_WEBHOOK_MIN_LEVEL_PRIORITY) || 3;

export async function POST(request: NextRequest) {
  if (!SECRET) {
    console.error("[sentry-webhook] SENTRY_WEBHOOK_SECRET not configured");
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const body = await request.text();

  // Reject replayed webhooks. Sentry sends sentry-hook-timestamp (Unix seconds).
  // Mirror the 5-minute window from auth/email-hook/route.ts.
  const sentryTimestamp = request.headers.get("sentry-hook-timestamp");
  if (sentryTimestamp) {
    const age = Date.now() - Number(sentryTimestamp) * 1000;
    if (!Number.isFinite(age) || age > 5 * 60 * 1000 || age < -60_000) {
      return NextResponse.json({ error: "Timestamp out of window" }, { status: 400 });
    }
  }

  const sig = request.headers.get("sentry-hook-signature");
  if (!verifySignature(body, sig)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: SentryHookPayload;
  try {
    payload = JSON.parse(body) as SentryHookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Only fire on issue-created events — resolved / assigned / etc. would
  // be noise during pilot. Sentry sends this as `action: "created"` for
  // new issues; alert rules send `action: "triggered"`.
  const action = payload.action;
  if (action && action !== "created" && action !== "triggered") {
    return NextResponse.json({ ok: true, skipped: `action=${action}` });
  }

  const issue = payload.data?.issue;
  if (!issue) {
    return NextResponse.json({ error: "Malformed payload" }, { status: 400 });
  }

  const level = (issue.level ?? "error").toLowerCase();
  const priority = LEVEL_PRIORITY[level] ?? 3;
  if (priority < MIN_LEVEL) {
    return NextResponse.json({ ok: true, skipped: `level=${level}` });
  }

  const env = payload.data?.event?.environment ?? "unknown";
  const project = issue.project?.slug ?? "unknown";
  const title = issue.title ?? issue.metadata?.value ?? "Untitled error";
  const link = issue.permalink ?? "";

  const headline = `[${env}/${project}] ${title}`;
  const message = link ? `${headline}\n${link}` : headline;

  // Custom Integration `issue.created` puts tags on data.issue.tags.
  // Alert-rule webhooks use data.event.tags. Try issue first (more
  // specific to our Internal Integration), fall back to event.
  const tags = payload.data?.issue?.tags ?? payload.data?.event?.tags;
  const ownerId = tagValue(tags, "owner_id");
  const propertyId = tagValue(tags, "property_id");

  if (ownerId || propertyId) {
    const host = notifySlackForHost({ ownerId, propertyId }, message, "error");
    // If we had host context but didn't match a registered pilot host,
    // also send to the default channel so the alert isn't lost while we
    // decide whether to add the host to the registry.
    if (!host) notifySlack(message, "error");
  } else {
    notifySlack(message, "error");
  }

  return NextResponse.json({ ok: true });
}
