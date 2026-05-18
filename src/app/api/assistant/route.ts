import { createAgentUIStreamResponse, ToolLoopAgent, stepCountIs } from "ai";
import { z } from "zod";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAssistantTools } from "@/lib/assistant/tools";
import { buildSystemPrompt } from "@/lib/assistant/system-prompt";
import { rateLimit } from "@/lib/rate-limit";
import { getProperty } from "@/lib/supabase/get-property-id";
import { requireFeature } from "@/lib/plans/server";
import { getPrimaryAIModel } from "@/lib/ai/provider-manager";
import { AIUsageLogger, estimateTokens } from "@/lib/ai/usage-logger";

// AI SDK v6 ships UI messages with `parts: [{type, text?}, ...]` instead of
// the legacy `content: string`. The previous schema (locked in #f50a2d8 for
// audit C4) rejected every request after the v6 upgrade — Bedly AI returned
// 400 silently and the page just hung. Keep the same security envelope
// (≤50 messages, ≤4kB text per part) on the new shape.
const messagePartSchema = z.object({
  type: z.string().max(64),
  text: z.string().max(4096).optional(),
}).passthrough();

const assistantRequestSchema = z.object({
  messages: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      parts: z.array(messagePartSchema).max(20),
    }).passthrough()
  ).max(50),
});

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase, user } = auth;

    const { success } = await rateLimit(`assistant:${user.id}`, 60, 60 * 60 * 1000);
    if (!success) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded. Try again in a few minutes." }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Plan gate: ai_replies requires Pro+
    const gate = await requireFeature("ai_replies");
    if (gate) return gate;

    const parsed = assistantRequestSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid request" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const { messages } = parsed.data;

    // Get property scoped to authenticated user — never use unscoped .limit(1).single()
    const property = await getProperty();

    // Pull timezone off the property's settings (set during the setup wizard).
    // Fallback to Europe/Rome matches Bedly's target market; assistant never
    // silently falls back to UTC which would give wrong dates early morning.
    const timeZone =
      (property.settings?.timezone as string | undefined) || "Europe/Rome";

    const tools = createAssistantTools(supabase, property.id, timeZone);
    const selectedModel = getPrimaryAIModel();
    const startedAt = new Date();

    const agent = new ToolLoopAgent({
      model: selectedModel.model,
      instructions: buildSystemPrompt(property.name, timeZone),
      tools,
      stopWhen: stepCountIs(5),
      onFinish: async (event) => {
        const usage = event.totalUsage;
        await AIUsageLogger.log({
          provider: selectedModel.providerId,
          feature: "assistant",
          model: selectedModel.modelName,
          propertyId: property.id,
          userId: user.id,
          context: { timeZone, steps: event.steps.length },
          inputTokens: usage.inputTokens ?? estimateTokens(messages),
          outputTokens: usage.outputTokens ?? 0,
          totalTokens: usage.totalTokens ?? 0,
          status: "success",
          latencyMs: Date.now() - startedAt.getTime(),
          requestStartedAt: startedAt,
        });
      },
    });

    return createAgentUIStreamResponse({
      agent,
      uiMessages: messages,
    });
  } catch (err) {
    console.error("[api/assistant POST]", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
