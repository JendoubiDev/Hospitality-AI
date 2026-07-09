import { anthropic } from "@ai-sdk/anthropic";
import { gateway, generateText, streamText, type CallSettings, type LanguageModel, type Prompt } from "ai";
import { AIUsageLogger, estimateTokens, type AIUsageStatus } from "./usage-logger";

type AITextRequest = Prompt &
  Pick<CallSettings, "temperature" | "maxOutputTokens" | "topP" | "stopSequences"> & {
    feature: string;
    propertyId?: string | null;
    userId?: string | null;
    context?: Record<string, unknown>;
    /**
     * When true, the system prompt is sent with `cache_control: {type:"ephemeral"}`
     * so Anthropic caches it across calls sharing the same system. Cache-reads
     * cost ~10% of normal input tokens. Effective when the same system text fires
     * repeatedly (assistant, ai-reply, listing-generator).
     */
    enableCaching?: boolean;
    /**
     * Override the language model for this request. Use when a cheaper model
     * (e.g. Haiku for translation) is sufficient and COGS reduction matters.
     */
    modelOverride?: LanguageModel;
    /**
     * Set false to pin the request to the PRIMARY provider only — no gateway
     * fallback. Required for identity features (extract-doc, face-match,
     * verify-document): their prompts carry guest ID documents and selfies,
     * and a silent failover would route that data to a provider (OpenAI via
     * Vercel AI Gateway) that is not in our GDPR sub-processor list. Text
     * features (concierge, replies, translate) keep the default fallback.
     */
    allowFallback?: boolean;
  };

type AITextResult = Awaited<ReturnType<typeof generateText>> & {
  providerId: string;
  modelName: string;
  fallbackUsed: boolean;
};

interface AIProvider {
  id: string;
  modelName: string;
  getModel(): LanguageModel;
}

const DEFAULT_CLAUDE_MODEL = "claude-sonnet-4-6";
const DEFAULT_GATEWAY_FALLBACK_MODEL = "openai/gpt-5.4-mini";

class ClaudeProvider implements AIProvider {
  readonly id = "claude";
  readonly modelName = process.env.AI_CLAUDE_MODEL || DEFAULT_CLAUDE_MODEL;

  getModel(): LanguageModel {
    return anthropic(this.modelName);
  }
}

class GatewayProvider implements AIProvider {
  readonly id = "fallback";
  readonly modelName = process.env.AI_FALLBACK_MODEL || DEFAULT_GATEWAY_FALLBACK_MODEL;

  getModel(): LanguageModel {
    // E-6 (audit): Vercel AI Gateway model, resolved lazily (auth/network
    // errors surface when the model is actually invoked, which the caller's
    // existing try/catch + retry loop already handles). Needs either
    // AI_GATEWAY_API_KEY set, or Vercel's automatic OIDC auth when deployed
    // on Vercel — if neither is present this throws at call time and the
    // provider loop below simply has nothing to fall back to, same as today.
    return gateway(this.modelName);
  }
}

function providerPriority(): string[] {
  const configured = process.env.AI_PROVIDER_PRIORITY?.split(",").map((provider) => provider.trim()).filter(Boolean);
  // E-6 (audit): default now includes the gateway fallback so an Anthropic
  // outage degrades to a second provider instead of hard-failing every AI
  // feature. Set AI_PROVIDER_PRIORITY=claude to disable it explicitly.
  return configured?.length ? configured : ["claude", "fallback"];
}

function getProvider(id: string): AIProvider | null {
  if (id === "claude" || id === "anthropic") return new ClaudeProvider();
  if (id === "fallback" || id === "gateway" || id === "openai" || id === "gemini") return new GatewayProvider();
  return null;
}

export function getPrimaryAIModel(): { providerId: string; modelName: string; model: LanguageModel } {
  const provider = providerPriority().map(getProvider).find((candidate): candidate is AIProvider => Boolean(candidate));
  if (!provider) throw new Error("No AI providers are configured");
  return { providerId: provider.id, modelName: provider.modelName, model: provider.getModel() };
}

function retryCount() {
  const configured = Number(process.env.AI_RETRY_ATTEMPTS ?? 1);
  return Number.isFinite(configured) ? Math.max(0, Math.min(configured, 3)) : 1;
}

function timeoutMs() {
  const configured = Number(process.env.AI_TIMEOUT_MS ?? 15000);
  return Number.isFinite(configured) ? Math.max(1000, Math.min(configured, 60000)) : 15000;
}

function isRetryableAIError(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    message.includes("rate") ||
    message.includes("quota") ||
    message.includes("timeout") ||
    message.includes("temporarily") ||
    message.includes("overloaded") ||
    message.includes("503") ||
    message.includes("429") ||
    message.includes("500")
  );
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "AI provider failed";
}

function promptForEstimation(request: AITextRequest) {
  return "prompt" in request ? request.prompt : request.messages;
}

// D-11 (audit): cache the system prompt the v6 way. To cache it, `system` must
// be a SystemModelMessage carrying the anthropic cacheControl provider option —
// the previous top-level `experimental_providerMetadata` is a pre-v6 field that
// AI SDK v6 silently ignores, so caching never actually happened (~0% hit).
// Anthropic ignores caching for prefixes below its min-token threshold, so this
// is safe even for short systems. Callers still opt in via enableCaching.
function buildSystem(request: AITextRequest): Prompt["system"] {
  const system = request.system;
  if (!system) return undefined;
  // Only the string form is wrapped for caching; a caller that already passes a
  // structured SystemModelMessage is left untouched.
  if (!request.enableCaching || typeof system !== "string") return system;
  return [
    {
      role: "system",
      content: system,
      providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
    },
  ];
}

export class AIProviderManager {
  async generateText(request: AITextRequest): Promise<AITextResult> {
    const providers = providerPriority().map(getProvider).filter((provider): provider is AIProvider => Boolean(provider));
    const startedAt = new Date();
    const inputTokens = estimateTokens(request.system) + estimateTokens(promptForEstimation(request));
    let lastError: unknown = null;

    // When a model override is given, wrap it as a single-provider list so
    // the retry/logging loop below works without branching.
    // allowFallback:false pins to the primary provider (see the field doc —
    // identity features must never fail over to a non-contracted processor).
    const effectiveProviders = request.modelOverride
      ? [{ id: "override", modelName: "override", getModel: () => request.modelOverride! } satisfies AIProvider]
      : request.allowFallback === false
        ? providers.slice(0, 1)
        : providers;

    for (const [providerIndex, provider] of effectiveProviders.entries()) {
      const attempts = retryCount() + 1;
      for (let attempt = 1; attempt <= attempts; attempt++) {
        const attemptStarted = Date.now();
        try {
          const result = await generateText({
            model: provider.getModel(),
            // Anthropic prompt caching (~10% of input cost on cache-reads) is
            // applied via buildSystem() when the caller opts in — see the note
            // there on why the old experimental_providerMetadata field was inert.
            system: buildSystem(request),
            ...(("prompt" in request && request.prompt !== undefined)
              ? { prompt: request.prompt }
              : { messages: request.messages }),
            temperature: request.temperature,
            maxOutputTokens: request.maxOutputTokens,
            topP: request.topP,
            stopSequences: request.stopSequences,
            timeout: { totalMs: timeoutMs() },
            maxRetries: 0,
          });
          const fallbackUsed = providerIndex > 0;
          const usage = result.totalUsage ?? result.usage;
          const outputTokens = usage?.outputTokens ?? estimateTokens(result.text);
          await AIUsageLogger.log({
            provider: provider.id,
            feature: request.feature,
            model: provider.modelName,
            propertyId: request.propertyId,
            userId: request.userId,
            context: { ...request.context, attempt, fallbackUsed },
            inputTokens: usage?.inputTokens ?? inputTokens,
            outputTokens,
            totalTokens: usage?.totalTokens ?? inputTokens + outputTokens,
            status: fallbackUsed ? "fallback_used" : "success",
            latencyMs: Date.now() - attemptStarted,
            requestStartedAt: startedAt,
          });

          // Mutate result instead of spreading — AI SDK v6's GenerateTextResult
          // exposes `text`, `content`, `finishReason`, `usage` as prototype
          // getters, NOT own properties. `{...result}` would silently drop them
          // and every caller (.text access) would receive undefined. Bug found
          // via #279/#280/#281 diagnostic chain: ai_debug_extractions row
          // showed result_keys = ["steps","_output","totalUsage", ...] with no
          // text/content/finishReason.
          Object.assign(result as object, {
            providerId: provider.id,
            modelName: provider.modelName,
            fallbackUsed,
          });
          return result as AITextResult;
        } catch (err) {
          lastError = err;
          const status: AIUsageStatus = providerIndex > 0 ? "fallback_used" : "failed";
          await AIUsageLogger.log({
            provider: provider.id,
            feature: request.feature,
            model: provider.modelName,
            propertyId: request.propertyId,
            userId: request.userId,
            context: { ...request.context, attempt },
            inputTokens,
            outputTokens: 0,
            totalTokens: inputTokens,
            status,
            errorMessage: errorMessage(err),
            latencyMs: Date.now() - attemptStarted,
            requestStartedAt: startedAt,
          });

          if (!isRetryableAIError(err)) break;
        }
      }
    }

    throw new Error(lastError ? "AI providers are temporarily unavailable" : "No AI providers are configured");
  }

  /**
   * D-6 (audit): streaming variant for latency-sensitive, user-facing generation
   * (the guest concierge). Returns the AI SDK StreamTextResult immediately —
   * callers stream it via `.toTextStreamResponse()`. Usage is logged in
   * onFinish (known only once the stream completes). No fallback loop: only
   * Claude is wired up, and a mid-stream provider switch isn't meaningful once
   * bytes have been sent. Errors surface via the stream / onError (logged);
   * the route wraps this in try/catch for the pre-stream failure path.
   */
  streamText(request: AITextRequest) {
    const { providerId, modelName, model } = getPrimaryAIModel();
    const startedAt = new Date();
    const attemptStarted = Date.now();
    const inputTokens = estimateTokens(request.system) + estimateTokens(promptForEstimation(request));

    return streamText({
      model: request.modelOverride ?? model,
      system: buildSystem(request),
      ...(("prompt" in request && request.prompt !== undefined)
        ? { prompt: request.prompt }
        : { messages: request.messages }),
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
      topP: request.topP,
      stopSequences: request.stopSequences,
      maxRetries: 0,
      onFinish: (event) => {
        const usage = event.totalUsage ?? event.usage;
        const outputTokens = usage?.outputTokens ?? estimateTokens(event.text);
        void AIUsageLogger.log({
          provider: providerId,
          feature: request.feature,
          model: modelName,
          propertyId: request.propertyId,
          userId: request.userId,
          context: { ...request.context, streamed: true },
          inputTokens: usage?.inputTokens ?? inputTokens,
          outputTokens,
          totalTokens: usage?.totalTokens ?? inputTokens + outputTokens,
          status: "success",
          latencyMs: Date.now() - attemptStarted,
          requestStartedAt: startedAt,
        });
      },
      onError: (event: { error: unknown }) => {
        void AIUsageLogger.log({
          provider: providerId,
          feature: request.feature,
          model: modelName,
          propertyId: request.propertyId,
          userId: request.userId,
          context: { ...request.context, streamed: true },
          inputTokens,
          outputTokens: 0,
          totalTokens: inputTokens,
          status: "failed",
          errorMessage: errorMessage(event.error),
          latencyMs: Date.now() - attemptStarted,
          requestStartedAt: startedAt,
        });
      },
    });
  }
}

export const aiProviderManager = new AIProviderManager();
