import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyQStash } from "@/lib/queue/qstash";
import { importFeed, type ImportFeed } from "@/lib/ical/import-feed";

export const maxDuration = 60;

/**
 * E-1: QStash worker — imports ONE iCal feed. Enqueued by the ical-import cron
 * (one message per feed). QStash retries a non-2xx with backoff and parks it in
 * the DLQ after the configured attempts. Signature-verified: this is a public
 * URL, so an unsigned/invalid request is rejected outright.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const valid = await verifyQStash(request, rawBody);
  if (!valid) {
    return NextResponse.json({ error: "Invalid or missing QStash signature" }, { status: 401 });
  }

  let feedId: string;
  try {
    feedId = (JSON.parse(rawBody) as { feedId?: string }).feedId ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  if (!feedId) {
    return NextResponse.json({ error: "feedId required" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: feed } = await supabase
    .from("ical_feeds")
    .select("id, room_id, property_id, url, channel")
    .eq("id", feedId)
    .eq("direction", "import")
    .eq("enabled", true)
    .maybeSingle();

  // Feed deleted/disabled between enqueue and delivery — ack (200) so QStash
  // doesn't retry a job that can never succeed.
  if (!feed) {
    return NextResponse.json({ ok: true, skipped: "feed not found or disabled" });
  }

  const result = await importFeed(supabase, feed as ImportFeed);
  if (!result.ok) {
    // Non-2xx → QStash retries → DLQ. importFeed already stamped last_error.
    return NextResponse.json({ error: result.error ?? "import failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
