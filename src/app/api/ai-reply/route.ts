import { NextRequest, NextResponse } from "next/server";
import { aiReplySchema } from "@/lib/validations";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { rateLimitByUserId } from "@/lib/rate-limit";
import { getProperty } from "@/lib/supabase/get-property-id";
import { requireFeature } from "@/lib/plans/server";
import { aiProviderManager } from "@/lib/ai/provider-manager";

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
    const rl = await rateLimitByUserId(user.id, 5, 60000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    // Plan gate: ai_replies requires Pro+
    const gate = await requireFeature("ai_replies");
    if (gate) return gate;

    const body = await request.json();
    const parsed = aiReplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { guestMessage, guestName, conversationHistory } = parsed.data;

    // Build property context server-side — never trust client-supplied property info
    const property = await getProperty();

    const result = await aiProviderManager.generateText({
      feature: "ai-reply",
      userId: user.id,
      propertyId: property.id,
      enableCaching: true,
      context: { historyMessages: conversationHistory?.length ?? 0 },
      system: `You are an AI assistant helping a small B&B manager reply to guest messages. Generate a suggested reply that the manager can approve, edit, or ignore.

Property info:
- Name: ${property.name}
- Address: ${property.address}

Write a friendly, professional reply as the property manager. Keep it concise (2-3 sentences max). Be warm and helpful. If relevant, mention specific property info. If the guest writes in a non-English language, reply in the same language. Do NOT include any prefix like "Manager:" — just the reply text.`,
      messages: [
        ...(conversationHistory || []).map((m) => ({
          role: (m.role === "guest" ? "user" : "assistant") as "user" | "assistant",
          content: m.text,
        })),
        { role: "user" as const, content: `Message from ${guestName}: ${guestMessage}` },
      ],
    });

    return NextResponse.json({ suggestion: result.text?.trim() ?? "" });
  } catch (err) {
    console.error("[api/ai-reply POST]", err);
    return NextResponse.json({ error: "Failed to generate reply" }, { status: 500 });
  }
}
