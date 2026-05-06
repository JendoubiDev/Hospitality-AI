import { createAdminClient } from "@/lib/supabase/admin";

export type AIUsageStatus = "success" | "failed" | "fallback_used";

export interface AIUsageLogInput {
  provider: string;
  feature: string;
  model: string;
  propertyId?: string | null;
  userId?: string | null;
  context?: Record<string, unknown>;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  status: AIUsageStatus;
  errorMessage?: string | null;
  latencyMs: number;
  requestStartedAt?: Date;
}

interface PricingConfig {
  inputPer1K: number;
  outputPer1K: number;
}

const MAX_ERROR_LENGTH = 500;
const MAX_CONTEXT_KEYS = 20;

function hasSupabaseLoggingEnv() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function estimateTokens(value: unknown): number {
  if (value == null) return 0;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return Math.ceil(text.length / 4);
}

function sanitizeErrorMessage(errorMessage?: string | null) {
  if (!errorMessage) return null;
  return errorMessage.replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]").slice(0, MAX_ERROR_LENGTH);
}

function sanitizeContext(context?: Record<string, unknown>) {
  if (!context) return {};
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(context).slice(0, MAX_CONTEXT_KEYS)) {
    if (/token|secret|key|password|authorization|cookie/i.test(key)) {
      safe[key] = "[redacted]";
    } else if (typeof value === "string") {
      safe[key] = value.slice(0, 300);
    } else if (typeof value === "number" || typeof value === "boolean" || value == null) {
      safe[key] = value;
    } else {
      safe[key] = "[structured]";
    }
  }
  return safe;
}

function parsePricingConfig(): Record<string, PricingConfig> {
  const raw = process.env.AI_PRICING_JSON;
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as Record<string, { inputPer1K?: unknown; outputPer1K?: unknown }>;
    return Object.fromEntries(
      Object.entries(parsed)
        .filter(([, value]) => typeof value.inputPer1K === "number" && typeof value.outputPer1K === "number")
        .map(([model, value]) => [
          model,
          { inputPer1K: value.inputPer1K as number, outputPer1K: value.outputPer1K as number },
        ])
    );
  } catch {
    return {};
  }
}

function estimateCostUsd(model: string, inputTokens: number, outputTokens: number) {
  const pricing = parsePricingConfig()[model];
  if (!pricing) return null;
  return (inputTokens / 1000) * pricing.inputPer1K + (outputTokens / 1000) * pricing.outputPer1K;
}

export class AIUsageLogger {
  static async log(input: AIUsageLogInput): Promise<void> {
    const inputTokens = input.inputTokens ?? 0;
    const outputTokens = input.outputTokens ?? 0;
    const totalTokens = input.totalTokens ?? inputTokens + outputTokens;
    const payload = {
      provider: input.provider,
      feature: input.feature,
      model: input.model,
      property_id: input.propertyId ?? null,
      user_id: input.userId ?? null,
      context: sanitizeContext(input.context),
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      total_tokens: totalTokens,
      cost_estimate_usd: estimateCostUsd(input.model, inputTokens, outputTokens),
      status: input.status,
      error_message: sanitizeErrorMessage(input.errorMessage),
      latency_ms: input.latencyMs,
      request_started_at: (input.requestStartedAt ?? new Date()).toISOString(),
    };

    if (!hasSupabaseLoggingEnv()) {
      console.info("[ai-usage]", payload);
      return;
    }

    try {
      const admin = createAdminClient();
      const { error } = await admin.from("ai_usage_logs").insert(payload);
      if (error) console.warn("[ai-usage] log insert failed", error.message);
    } catch (err) {
      console.warn("[ai-usage] log unavailable", err instanceof Error ? err.message : "unknown error");
    }
  }
}
