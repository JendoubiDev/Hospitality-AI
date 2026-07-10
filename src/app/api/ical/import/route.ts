import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { requireCronAuth } from "@/lib/cron-auth";
import { enqueue } from "@/lib/queue/qstash";
import { importFeed, type ImportFeed } from "@/lib/ical/import-feed";

export const maxDuration = 120;

export async function GET(request: NextRequest) {
  // Accept either the Vercel cron secret (automated) or an authenticated manager session (manual "Sync now")
  const authHeader = request.headers.get("authorization");
  const isCron = Boolean(authHeader);
  if (isCron) {
    const cronAuthError = requireCronAuth(request);
    if (cronAuthError) return cronAuthError;
  }
  let sessionPropertyId: string | null = null;
  if (!isCron) {
    const supabaseSession = await createClient();
    const { data: { user }, error } = await supabaseSession.auth.getUser();
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Scope the sync to the authenticated manager's property only
    sessionPropertyId = await getPropertyId();
  }

  const supabase = createAdminClient();

  // Get enabled import feeds — scoped to the caller's property when session-authenticated
  let feedsQuery = supabase
    .from("ical_feeds")
    .select("id, room_id, property_id, url, channel")
    .eq("direction", "import")
    .eq("enabled", true);

  if (sessionPropertyId) {
    feedsQuery = feedsQuery.eq("property_id", sessionPropertyId);
  }

  const { data: feeds, error } = await feedsQuery;

  if (error || !feeds || feeds.length === 0) {
    return NextResponse.json({ message: "No feeds to sync", synced: 0 });
  }

  // Cron path (E-1): fan out via QStash — one signed job per feed, each with
  // independent retry + DLQ — instead of the old all-feeds-in-one-invocation
  // Promise.allSettled that shared a single 120s budget and had no per-feed
  // retry (it hit the wall as feed count grew).
  if (isCron) {
    const hourBucket = new Date().toISOString().slice(0, 13); // dedup enqueues within the hour
    let enqueued = 0;
    for (const feed of feeds as ImportFeed[]) {
      try {
        await enqueue(
          "/api/queue/ical-import",
          { feedId: feed.id },
          { deduplicationId: `ical-${feed.id}-${hourBucket}` },
        );
        enqueued++;
      } catch (e) {
        console.error("[ical/import] enqueue failed for feed", feed.id, e);
        Sentry.captureException(e, { extra: { context: "ical/import:enqueue", feedId: feed.id } });
      }
    }
    // E·N-1 (Round 2 review): an unset QSTASH_TOKEN makes every enqueue throw
    // — previously this returned 200 with enqueued:0 and iCal import was
    // silently dead. Total failure with work pending is now a non-2xx cron
    // result, which Vercel cron monitoring + Sentry surface.
    if (enqueued === 0 && feeds.length > 0) {
      Sentry.captureMessage("ical/import: ALL enqueues failed — queue misconfigured or down", {
        level: "error",
        extra: { feeds: feeds.length },
      });
      return NextResponse.json({ error: "All enqueues failed", feeds: feeds.length }, { status: 500 });
    }
    return NextResponse.json({ message: `Enqueued ${enqueued} feeds`, enqueued });
  }

  // Manual "Sync now": scoped to one property (few feeds) and interactive — the
  // host expects an immediate result, so run inline rather than enqueue.
  const results = await Promise.allSettled((feeds as ImportFeed[]).map((f) => importFeed(supabase, f)));
  const totalSynced = results.filter((r) => r.status === "fulfilled" && r.value.ok).length;
  const totalErrors = results.length - totalSynced;

  return NextResponse.json({
    message: `Synced ${totalSynced} feeds, ${totalErrors} errors`,
    synced: totalSynced,
    errors: totalErrors,
  });
}
