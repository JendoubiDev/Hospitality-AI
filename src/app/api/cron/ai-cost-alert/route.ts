import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import { notifySlack } from "@/lib/slack";

/**
 * Daily AI cost watchdog. Sums today's `ai_usage_logs.cost_estimate_usd`
 * and pings Slack if it crosses `AI_COST_DAILY_THRESHOLD_USD` (default $5,
 * env-configurable so we can raise it post-pilot without a deploy).
 *
 * Runs at 23:55 UTC so the day's usage is essentially complete. Also
 * flags any single property that burned >$20 in a day (likely abuse or
 * a runaway loop on the assistant / concierge endpoint).
 *
 * Cost data is only meaningful when AI_PRICING_JSON is set — otherwise
 * `cost_estimate_usd` is null and this cron noops with a heads-up.
 */
export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const threshold = Number(process.env.AI_COST_DAILY_THRESHOLD_USD) || 5;
  const perPropertyThreshold = Number(process.env.AI_COST_PER_PROPERTY_THRESHOLD_USD) || 20;

  const supabase = createAdminClient();

  // Window: last 24h (we run at 23:55 UTC so this catches "today")
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from("ai_usage_logs")
    .select("feature, property_id, cost_estimate_usd, total_tokens, status")
    .gte("request_started_at", since);

  if (error) {
    console.error("[ai-cost-alert] db error:", error);
    return NextResponse.json({ error: "query failed" }, { status: 500 });
  }

  const rows = data ?? [];
  const totalRequests = rows.length;
  const totalTokens = rows.reduce((sum, r) => sum + (r.total_tokens ?? 0), 0);
  const failures = rows.filter((r) => r.status === "failed").length;

  // If pricing isn't configured, every cost is null — no signal to alert on.
  // Notify ops once so we know the watchdog is wired but blind.
  const withCost = rows.filter((r) => r.cost_estimate_usd != null);
  if (withCost.length === 0 && totalRequests > 0) {
    notifySlack(
      `AI cost watchdog ran but cost data is null on all ${totalRequests} requests today. ` +
        `Set AI_PRICING_JSON in Vercel so cost_estimate_usd gets populated.`,
      "info"
    );
    return NextResponse.json({ totalRequests, totalCost: null, alerted: false });
  }

  const totalCost = withCost.reduce((sum, r) => sum + Number(r.cost_estimate_usd ?? 0), 0);

  // Per-property aggregation for hotspot detection
  const perProperty = new Map<string, { cost: number; requests: number }>();
  for (const r of withCost) {
    const key = r.property_id ?? "no-property";
    const cur = perProperty.get(key) ?? { cost: 0, requests: 0 };
    cur.cost += Number(r.cost_estimate_usd ?? 0);
    cur.requests += 1;
    perProperty.set(key, cur);
  }
  const hotspots = Array.from(perProperty.entries())
    .filter(([, v]) => v.cost > perPropertyThreshold)
    .sort((a, b) => b[1].cost - a[1].cost);

  // Per-feature breakdown — added to every alert so we know which surface drove the spike
  const perFeature = new Map<string, { cost: number; requests: number }>();
  for (const r of withCost) {
    const cur = perFeature.get(r.feature) ?? { cost: 0, requests: 0 };
    cur.cost += Number(r.cost_estimate_usd ?? 0);
    cur.requests += 1;
    perFeature.set(r.feature, cur);
  }
  const topFeatures = Array.from(perFeature.entries())
    .sort((a, b) => b[1].cost - a[1].cost)
    .slice(0, 5)
    .map(([feat, v]) => `${feat}=$${v.cost.toFixed(2)} (${v.requests})`)
    .join(", ");

  const shouldAlert = totalCost > threshold || hotspots.length > 0;

  if (shouldAlert) {
    const lines: string[] = [];
    if (totalCost > threshold) {
      lines.push(
        `AI cost last 24h: *$${totalCost.toFixed(2)}* (threshold $${threshold}). ` +
          `${totalRequests} requests · ${(totalTokens / 1000).toFixed(0)}K tokens · ${failures} failed.`
      );
    }
    if (hotspots.length > 0) {
      const list = hotspots
        .slice(0, 5)
        .map(([id, v]) => `\`${id.slice(0, 8)}\`=$${v.cost.toFixed(2)}`)
        .join(", ");
      lines.push(`Properties over $${perPropertyThreshold}: ${list}`);
    }
    if (topFeatures) lines.push(`Top features: ${topFeatures}`);

    notifySlack(lines.join("\n"), "error");
  }

  return NextResponse.json({
    success: true,
    window: "24h",
    totalRequests,
    totalCost: Number(totalCost.toFixed(4)),
    totalTokens,
    failures,
    hotspots: hotspots.length,
    alerted: shouldAlert,
  });
}
