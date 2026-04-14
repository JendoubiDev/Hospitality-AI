import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { aiReplySchema } from "@/lib/validations";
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
    const parsed = aiReplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { guestMessage, guestName, conversationHistory, propertyContext } = parsed.data;

    const historyText = (conversationHistory || [])
      .map((m) => `${m.role === "guest" ? guestName : "Manager"}: ${m.text}`)
      .join("\n");

    const { text } = await generateText({
      model: anthropic("claude-sonnet-4-20250514"),
      prompt: `You are an AI assistant helping a small B&B manager reply to guest messages. Generate a suggested reply that the manager can approve, edit, or ignore.

Property info:
- Name: ${propertyContext?.name || "Your Property"}
- Address: ${propertyContext?.address || ""}
- Check-in: 3:00 PM, Check-out: 11:00 AM
- Free Wi-Fi, free parking, breakfast available (€12/person)
- Self check-in with smart lock code
- Airport transfer available (€35)

Conversation so far:
${historyText}

Latest message from ${guestName}:
"${guestMessage}"

Write a friendly, professional reply as the property manager. Keep it concise (2-3 sentences max). Be warm and helpful. If relevant, mention specific property info. If the guest writes in a non-English language, reply in the same language. Do NOT include any prefix like "Manager:" — just the reply text.`,
    });

    return NextResponse.json({ suggestion: text.trim() });
  } catch (err) {
    console.error("[api/ai-reply POST]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to generate reply" }, { status: 500 });
  }
}
