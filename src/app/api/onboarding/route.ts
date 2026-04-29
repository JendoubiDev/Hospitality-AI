import { createAgentUIStreamResponse } from "ai";
import { onboardingAgent } from "@/lib/agents/onboarding-agent";
import { onboardingSchema } from "@/lib/validations";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    // Rate limit: 20 requests per hour per IP
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = await rateLimit(`onboarding:${ip}`, 20, 60 * 60 * 1000);
    if (!rl.success) {
      return new Response(JSON.stringify({ error: "Too many requests" }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.issues[0]?.message || "Invalid input" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    return createAgentUIStreamResponse({
      agent: onboardingAgent,
      uiMessages: parsed.data.messages,
    });
  } catch (err) {
    console.error("[api/onboarding POST]", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
