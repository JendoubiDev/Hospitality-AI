import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertExternalUrl } from "@/lib/utils/safe-fetch-url";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  // Get all enabled import feeds
  const { data: feeds, error } = await supabase
    .from("ical_feeds")
    .select("id, room_id, property_id, url, channel")
    .eq("direction", "import")
    .eq("enabled", true);

  if (error || !feeds || feeds.length === 0) {
    return NextResponse.json({ message: "No feeds to sync", synced: 0 });
  }

  let totalSynced = 0;
  let totalErrors = 0;

  for (const feed of feeds) {
    if (!feed.url) continue;

    try {
      // SSRF guard: block non-http(s), private IPs, metadata endpoints.
      const safeUrl = await assertExternalUrl(feed.url);
      // Fetch external iCal
      const res = await fetch(safeUrl, {
        headers: { "User-Agent": "Bedly/1.0 iCal Sync" },
        signal: AbortSignal.timeout(15000),
        redirect: "manual",
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const icsText = await res.text();

      // Parse iCal using dynamic import (node-ical is CJS)
      const ical = await import("node-ical");
      const events = ical.parseICS(icsText);

      const blocks: Array<{
        feed_id: string;
        room_id: string;
        external_uid: string;
        summary: string;
        check_in: string;
        check_out: string;
        channel: string;
      }> = [];

      for (const [uid, event] of Object.entries(events)) {
        const ev = event as Record<string, unknown>;
        if (ev.type !== "VEVENT" || !ev.start || !ev.end) continue;

        const start = ev.start instanceof Date ? ev.start : new Date(ev.start as string);
        const end = ev.end instanceof Date ? ev.end : new Date(ev.end as string);

        // Skip events in the past
        if (end < new Date()) continue;

        blocks.push({
          feed_id: feed.id,
          room_id: feed.room_id,
          external_uid: uid || `${feed.id}-${start.toISOString()}`,
          summary: (typeof ev.summary === "string" ? ev.summary : "Blocked").slice(0, 200),
          check_in: start.toISOString().split("T")[0],
          check_out: end.toISOString().split("T")[0],
          channel: feed.channel,
        });
      }

      if (blocks.length > 0) {
        // Upsert blocks (update existing, insert new)
        const { error: upsertError } = await supabase
          .from("ical_blocks")
          .upsert(blocks, { onConflict: "feed_id,external_uid" });

        if (upsertError) throw upsertError;
      }

      // Remove blocks that no longer exist in the feed
      const currentUids = blocks.map((b) => b.external_uid);
      if (currentUids.length > 0) {
        await supabase
          .from("ical_blocks")
          .delete()
          .eq("feed_id", feed.id)
          .not("external_uid", "in", `(${currentUids.map((u) => `"${u}"`).join(",")})`);
      } else {
        // No events in feed — remove all blocks for this feed
        await supabase
          .from("ical_blocks")
          .delete()
          .eq("feed_id", feed.id);
      }

      // Update feed status
      await supabase
        .from("ical_feeds")
        .update({ last_synced_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString() })
        .eq("id", feed.id);

      totalSynced++;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Unknown error";
      await supabase
        .from("ical_feeds")
        .update({ last_error: errorMsg, updated_at: new Date().toISOString() })
        .eq("id", feed.id);
      totalErrors++;
    }
  }

  return NextResponse.json({
    message: `Synced ${totalSynced} feeds, ${totalErrors} errors`,
    synced: totalSynced,
    errors: totalErrors,
  });
}
