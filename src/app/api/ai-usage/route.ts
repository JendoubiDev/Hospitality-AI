import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { tryGetPropertyId } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

type AIUsageRow = {
  id: string;
  provider: string;
  feature: string;
  model: string;
  property_id: string | null;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost_estimate_usd: number | null;
  status: string;
  error_message: string | null;
  latency_ms: number | null;
  request_started_at: string;
};

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const propertyId = await tryGetPropertyId();
  if (!propertyId) return NextResponse.json({ usage: [], daily: [], weekly: [] });

  const limit = Math.min(Number(request.nextUrl.searchParams.get("limit") || 100), 500);
  const days = Math.min(Number(request.nextUrl.searchParams.get("days") || 7), 90);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("ai_usage_logs")
    .select("id, provider, feature, model, property_id, input_tokens, output_tokens, total_tokens, cost_estimate_usd, status, error_message, latency_ms, request_started_at")
    .eq("property_id", propertyId)
    .gte("request_started_at", since)
    .order("request_started_at", { ascending: false })
    .limit(limit);

  if (error) return NextResponse.json({ error: "Failed to load AI usage" }, { status: 500 });

  const usage = (data ?? []) as AIUsageRow[];
  const daily = aggregateBy(usage, (row) => row.request_started_at.slice(0, 10));
  const weekly = aggregateBy(usage, (row) => weekKey(row.request_started_at));

  return NextResponse.json({ usage, daily, weekly });
}

function aggregateBy(rows: AIUsageRow[], keyFor: (row: AIUsageRow) => string) {
  const groups = new Map<string, { period: string; requests: number; tokens: number; cost_estimate_usd: number; failures: number }>();

  for (const row of rows) {
    const period = keyFor(row);
    const current = groups.get(period) ?? { period, requests: 0, tokens: 0, cost_estimate_usd: 0, failures: 0 };
    current.requests += 1;
    current.tokens += row.total_tokens ?? 0;
    current.cost_estimate_usd += Number(row.cost_estimate_usd ?? 0);
    if (row.status === "failed") current.failures += 1;
    groups.set(period, current);
  }

  return Array.from(groups.values()).sort((a, b) => b.period.localeCompare(a.period));
}

function weekKey(value: string) {
  const date = new Date(value);
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  return start.toISOString().slice(0, 10);
}
