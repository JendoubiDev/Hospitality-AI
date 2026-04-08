import { createAgentUIStreamResponse } from "ai";
import { onboardingAgent } from "@/lib/agents/onboarding-agent";

export const maxDuration = 60;

export async function POST(req: Request) {
  const { messages } = await req.json();

  return createAgentUIStreamResponse({
    agent: onboardingAgent,
    uiMessages: messages,
  });
}
