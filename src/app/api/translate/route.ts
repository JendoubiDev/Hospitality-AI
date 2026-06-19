import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { rateLimitByUserId } from "@/lib/rate-limit";
import { requireFeature } from "@/lib/plans/server";
import { tryGetPropertyId } from "@/lib/supabase/get-property-id";
import { aiProviderManager } from "@/lib/ai/provider-manager";
import { anthropic } from "@ai-sdk/anthropic";

// Translation is a deterministic, low-creativity task — Haiku is ~20x cheaper
// than Sonnet and equivalent quality for this use case.
const haikuModel = anthropic(process.env.AI_HAIKU_MODEL ?? "claude-haiku-4-5-20251001");

export const maxDuration = 15;
const MAX_TEXT_LENGTH = 5000;

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const userId = auth.user?.id;
  if (userId) {
    const rl = await rateLimitByUserId(`translate:${userId}`, 30, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }

  // Plan gate: ai_translation requires Pro+
  const gate = await requireFeature("ai_translation");
  if (gate) return gate;

  const body = await request.json();
  const { text, targetLanguage } = body;

  if (!text || !targetLanguage) {
    return NextResponse.json({ error: "Missing text or targetLanguage" }, { status: 400 });
  }

  if (typeof text !== "string" || text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json({ error: `Text too long (max ${MAX_TEXT_LENGTH} chars)` }, { status: 400 });
  }

  try {
    const propertyId = await tryGetPropertyId();

    // P-H6: translation + language detection are independent AI calls. Running
    // them in parallel roughly halves route latency (~150-400ms saved).
    const [translated, detectedLang] = await Promise.all([
      aiProviderManager.generateText({
        feature: "translate",
        userId,
        propertyId,
        modelOverride: haikuModel,
        context: { targetLanguage },
        prompt: `Translate the following message to ${targetLanguage}. Return ONLY the translated text, nothing else. Do not add quotes, explanations, or notes. If the text is already in ${targetLanguage}, return it unchanged.

Text to translate:
${text}`,
      }),
      aiProviderManager.generateText({
        feature: "translate:detect-language",
        userId,
        propertyId,
        modelOverride: haikuModel,
        context: { targetLanguage },
        prompt: `What language is this text written in? Reply with ONLY the language name in English (e.g. "Croatian", "Italian", "German"). Nothing else.

Text: ${text}`,
      }),
    ]);

    return NextResponse.json({
      translated: translated.text.trim(),
      detectedLanguage: detectedLang.text.trim(),
    });
  } catch (err) {
    console.error("[api/translate]", err);
    return NextResponse.json({ error: "Translation failed" }, { status: 500 });
  }
}
