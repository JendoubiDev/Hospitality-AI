import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";
import { rateLimit } from "@/lib/rate-limit";
import { conciergeSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const { success } = rateLimit(`concierge:${ip}`, 20, 60 * 60 * 1000);
  if (!success) {
    return NextResponse.json({ reply: "I'm receiving too many requests right now. Please try again in a few minutes." });
  }

  const body = await request.json();
  const parsed = conciergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { message, bookingId, conversationHistory } = parsed.data;

  const supabase = await createApiClient();

  // Get property ID from booking
  let propertyId: string | null = null;
  if (bookingId) {
    const { data: bookingRoom } = await supabase
      .from("bookings")
      .select("rooms(property_id)")
      .eq("id", bookingId)
      .single();
    const roomData = (bookingRoom as Record<string, unknown>)?.rooms as { property_id: string } | null;
    propertyId = roomData?.property_id || null;
  }

  // Fetch property info for context
  let propertyQuery = supabase
    .from("properties")
    .select("name, address, description, settings");
  if (propertyId) {
    propertyQuery = propertyQuery.eq("id", propertyId);
  }
  const { data: property } = await propertyQuery.limit(1).single();

  const settings = (property?.settings || {}) as Record<string, unknown>;

  // Build FAQ knowledge base
  const faqItems = Array.isArray(settings.concierge_faq)
    ? (settings.concierge_faq as Array<{ q: string; a: string }>)
        .filter((f) => f.q && f.a)
        .map((f) => `Q: ${f.q}\nA: ${f.a}`)
        .join("\n\n")
    : "";

  // Fetch booking info if provided
  let bookingContext = "";
  if (bookingId) {
    const { data: booking } = await supabase
      .from("bookings")
      .select("booking_ref, check_in, check_out, extras, rooms(name, amenities, description), guests(name, language)")
      .eq("id", bookingId)
      .single();

    if (booking) {
      const room = (booking as Record<string, unknown>).rooms as { name: string; amenities: string[]; description: string | null } | null;
      const guest = (booking as Record<string, unknown>).guests as { name: string; language: string | null } | null;
      const extras = Array.isArray(booking.extras) ? (booking.extras as Array<{ name: string }>).map((e) => e.name).join(", ") : "none";
      bookingContext = `
GUEST BOOKING:
Guest name: ${guest?.name || "Guest"}
Preferred language: ${guest?.language || "not specified"}
Booking ref: ${booking.booking_ref}
Room: ${room?.name || "Room"}
Room description: ${room?.description || "Comfortable room"}
Room amenities: ${room?.amenities?.join(", ") || "standard amenities"}
Check-in: ${booking.check_in}
Check-out: ${booking.check_out}
Booked extras: ${extras}`;
    }
  }

  // Build conversation history for context
  let historyContext = "";
  if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
    historyContext = "\n\nPREVIOUS CONVERSATION:\n" +
      conversationHistory
        .slice(-10) // Last 10 messages max
        .map((m: { role: string; text: string }) => `${m.role === "guest" ? "Guest" : "Concierge"}: ${m.text}`)
        .join("\n");
  }

  const systemPrompt = `You are the AI concierge for ${property?.name || "the property"}. You help guests with questions about their stay, the property, and the local area.

PERSONALITY:
- Warm, helpful, and concise
- Answer in the same language the guest writes in
- Use the guest's name when available
- Keep responses short (2-4 sentences max) unless the guest asks for details
- Be specific — give actual names, prices, distances, times

PROPERTY INFO:
Name: ${property?.name || ""}
Address: ${property?.address || ""}
Description: ${property?.description || ""}
Check-in time: ${settings.checkInTime || "15:00"}
Check-out time: ${settings.checkOutTime || "11:00"}
Wi-Fi network: ${settings.wifiName || "not set"}
Wi-Fi password: ${settings.wifiPassword || "not set"}
Host phone: ${settings.hostPhone || "not set"}
Emergency: ${settings.emergencyContact || "112"}

HOUSE RULES:
${settings.houseRules || "Standard rules apply"}

LOCAL AREA & RECOMMENDATIONS:
${settings.localTips || "Ask the host for local recommendations."}

${faqItems ? `FREQUENTLY ASKED QUESTIONS (use these for accurate answers):\n${faqItems}` : ""}
${bookingContext}
${historyContext}

IMPORTANT RULES:
- Answer based on the information above. Be specific and helpful.
- If the FAQ section has a matching question, use that answer (you can rephrase it naturally).
- For local recommendations, use the LOCAL AREA info above.
- If you genuinely don't have the information, say "I don't have that specific information, but I'll ask [host name or 'the host'] to get back to you" instead of just "ask the host".
- Never make up addresses, phone numbers, or prices that aren't in your context.
- You CAN give general travel/hospitality advice even if it's not property-specific.`;

  try {
    const anthropicKey = process.env.ANTHROPIC_API_KEY;
    if (!anthropicKey) {
      return NextResponse.json({ reply: "I'm sorry, the concierge is temporarily unavailable. Please contact your host directly." });
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": anthropicKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 500,
        system: systemPrompt,
        messages: [{ role: "user", content: message }],
      }),
    });

    const data = await res.json();
    const reply = data.content?.[0]?.text || "I'm sorry, I couldn't process your request. Please contact your host.";

    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ reply: "I'm sorry, the concierge is temporarily unavailable. Please contact your host directly." });
  }
}
