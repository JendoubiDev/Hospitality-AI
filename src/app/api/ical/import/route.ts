import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { assertExternalUrl } from "@/lib/utils/safe-fetch-url";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { requireCronAuth } from "@/lib/cron-auth";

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

  type Feed = NonNullable<typeof feeds>[number];

  async function fetchAndUpsertFeed(feed: Feed): Promise<{ ok: boolean }> {
    if (!feed.url) return { ok: true };

    try {
      // SSRF guard: block non-http(s), private IPs, metadata endpoints, and
      // decimal/octal/hex/IPv6-mapped encodings. assertExternalUrl resolves DNS
      // and rejects if ANY A/AAAA record is private.
      //
      // NOTE: we deliberately fetch the validated hostname URL, NOT a rewritten
      // bare-IP URL. Connecting to `https://<ip>/` with a Host override does not
      // work: the `Host` header is a forbidden fetch header (silently dropped)
      // and TLS validates the cert against the IP literal → mismatch breaks every
      // HTTPS feed (Airbnb/Booking/Google). A bare IPv6 literal also crashes
      // `new URL()`. The residual DNS-rebinding TOCTOU window is narrow; true
      // pinning would require a custom undici dispatcher (connect.lookup) that
      // keeps SNI = hostname — out of scope here.
      const { url: safeUrl } = await assertExternalUrl(feed.url);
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
          external_uid: (uid || `${feed.id}-${start.toISOString()}`).slice(0, 500),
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
        const sanitizedUids = currentUids.map(u => u.replace(/['"\\]/g, "").slice(0, 500));
        await supabase
          .from("ical_blocks")
          .delete()
          .eq("feed_id", feed.id)
          .not("external_uid", "in", `(${sanitizedUids.map((u) => `"${u}"`).join(",")})`);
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

      return { ok: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Unknown error";
      await supabase
        .from("ical_feeds")
        .update({ last_error: errorMsg, updated_at: new Date().toISOString() })
        .eq("id", feed.id);
      return { ok: false };
    }
  }

  // Fetch all feeds in parallel — network-bound, not CPU-bound.
  // Even 50 feeds complete in ~15s this way vs ~750s sequential.
  const results = await Promise.allSettled(feeds.map(fetchAndUpsertFeed));
  const totalSynced = results.filter(r => r.status === "fulfilled" && r.value.ok).length;
  const totalErrors = results.length - totalSynced;

  return NextResponse.json({
    message: `Synced ${totalSynced} feeds, ${totalErrors} errors`,
    synced: totalSynced,
    errors: totalErrors,
  });
}
