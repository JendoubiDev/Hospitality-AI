import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { rateLimitByUserId } from "@/lib/rate-limit";
import { getProperty } from "@/lib/supabase/get-property-id";
import { aiProviderManager } from "@/lib/ai/provider-manager";
import { z } from "zod";

export const maxDuration = 15;

const schema = z.object({
  reviewText: z.string().min(1).max(5000),
  rating: z.number().min(1).max(5),
  tone: z.enum(["professional", "friendly", "apologetic"]),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  // Rate limit: 20 review responses per hour per user
  const rl = await rateLimitByUserId(`review-response:${auth.user.id}`, 20, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { reviewText, rating, tone } = parsed.data;
  const property = await getProperty();

  const toneInstructions = {
    professional: "Use a professional, polished tone. Formal but warm.",
    friendly: "Use a warm, personal, casual tone. Like a friend responding.",
    apologetic: "Use an empathetic, apologetic tone. Acknowledge the issue sincerely.",
  };

  const ratingInstructions = {
    5: "This is a glowing 5-star review. Thank them warmly, mention something specific from their review, and invite them back.",
    4: "This is a positive 4-star review. Thank them, acknowledge any constructive feedback, and show you're always improving.",
    3: "This is a mixed 3-star review. Acknowledge both the positives and the concerns. Show you take feedback seriously.",
    2: "This is a negative 2-star review. Apologize sincerely, address the specific issue, explain what corrective action was taken.",
    1: "This is a very negative 1-star review. Apologize, take responsibility, explain what you've done to fix it, and offer to discuss offline.",
  };

  try {
    const result = await aiProviderManager.generateText({
      feature: "review-response",
      userId: auth.user.id,
      propertyId: property.id,
      context: { rating, tone },
      prompt: `You are the owner of ${property.name}, a hospitality property at ${property.address}.

Write a response to the following guest review on Google Business.

REVIEW (${rating} stars):
"${reviewText}"

TONE: ${toneInstructions[tone]}

RATING GUIDANCE: ${ratingInstructions[rating as keyof typeof ratingInstructions]}

RULES:
- Respond in the SAME LANGUAGE as the review
- Keep it under 150 words (Google best practice)
- Start with gratitude (even for negative reviews)
- Mention something specific from the review to show you read it
- Never be defensive or argumentative
- For negative reviews: acknowledge, apologize, explain corrective action
- For positive reviews: express genuine gratitude, mention a specific detail, invite back
- Sign with the host's first name and property name
- Do NOT use emojis
- Do NOT start with "Dear" (too formal for Google)

Return ONLY the response text, nothing else.`,
    });

    return NextResponse.json({ response: result.text?.trim() ?? "" });
  } catch (err) {
    console.error("[api/review-response]", err);
    return NextResponse.json({ error: "Failed to generate response" }, { status: 500 });
  }
}
