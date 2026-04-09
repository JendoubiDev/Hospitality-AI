import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const { guestMessage, guestName, conversationHistory, propertyContext } = await request.json();

  const historyText = (conversationHistory || [])
    .map((m: { role: string; text: string }) => `${m.role === "guest" ? guestName : "Manager"}: ${m.text}`)
    .join("\n");

  try {
    const { text } = await generateText({
      model: anthropic("claude-sonnet-4-20250514"),
      prompt: `You are an AI assistant helping a small B&B manager reply to guest messages. Generate a suggested reply that the manager can approve, edit, or ignore.

Property info:
- Name: ${propertyContext?.name || "Casa Galati"}
- Address: ${propertyContext?.address || "Via delle Rose 15, Toscana, Italy"}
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
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to generate reply" }, { status: 500 });
  }
}
