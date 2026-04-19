import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { aiGenerateSchema } from "@/lib/validations";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { rateLimitByUserId } from "@/lib/rate-limit";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    // Auth check
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          },
        },
      }
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Per-user rate limit: 5 req/min
    const rl = rateLimitByUserId(user.id, 5, 60000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = aiGenerateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { type, context } = parsed.data;

    const prompts: Record<string, string> = {
      description: `Write a short, inviting description (2-3 sentences) for a hospitality property called "${context.name}" located at "${context.address}". Make it warm and appealing to travelers. Do not use quotes. Respond with ONLY the description text, nothing else.`,
      roomDescription: `Write a short, inviting description (1-2 sentences) for a hotel room called "${context.name}" which is a ${context.type} room, ${context.sizeSqm || ""}m², max ${context.maxGuests || 2} guests, with amenities: ${context.amenities || "Wi-Fi"}. Make it appealing. Respond with ONLY the description text.`,
      suggestAmenities: `Suggest 6-8 common amenities for a ${context.type || "Double"} hotel room that is ${context.sizeSqm || 25}m². Return ONLY a comma-separated list like: Wi-Fi, A/C, TV, Mini Bar. No other text.`,
      suggestPrice: `Suggest a fair nightly price in EUR for a ${context.type || "Double"} hotel room, ${context.sizeSqm || 25}m², with amenities: ${context.amenities || "Wi-Fi, A/C"}, located in ${context.location || "Europe"}. Consider it's a small B&B. Return ONLY a number like: 85. No currency symbol, no other text.`,
      suggestExtras: `Suggest 4-5 common extras/add-ons for a small B&B with pricing. Return ONLY a JSON array like: [{"name":"Breakfast","price":12,"unit":"person/night","icon":"🥐"},{"name":"Parking","price":8,"unit":"night","icon":"🅿️"}]. Valid units: person/night, night, one-way, flat.`,
    };

    const prompt = prompts[type];
    if (!prompt) return NextResponse.json({ error: "Unknown type" }, { status: 400 });

    const { text } = await generateText({
      model: anthropic("claude-sonnet-4-20250514"),
      prompt,
    });
    return NextResponse.json({ result: text.trim() });
  } catch (err) {
    console.error("[api/ai-generate POST]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "AI generation failed" }, { status: 500 });
  }
}
