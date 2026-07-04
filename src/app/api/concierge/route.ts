import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";
import { rateLimit } from "@/lib/rate-limit";
import { conciergeSchema } from "@/lib/validations";
import { validateGuideToken } from "@/lib/guide-token";
import { requireFeatureForProperty } from "@/lib/plans/server";
import { aiProviderManager } from "@/lib/ai/provider-manager";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  const { success } = await rateLimit(`concierge:${ip}`, 20, 60 * 60 * 1000);
  if (!success) {
    return NextResponse.json({ reply: "I'm receiving too many requests right now. Please try again in a few minutes." });
  }

  const body = await request.json();
  const parsed = conciergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { message, bookingId, token, conversationHistory } = parsed.data;

  // bookingId is required — it's how we derive the property server-side
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  // Require a signed guide token so enumeration of booking IDs can't trigger
  // arbitrary Anthropic spend. Guests already have the token from their booking link.
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
  }

  const supabase = await createApiClient();

  // Single query: derive property_id + booking context in one round-trip.
  // Never trust client-supplied property — always derive server-side from booking.
  const { data: booking } = await supabase
    .from("bookings")
    .select("booking_ref, check_in, check_out, extras, rooms(property_id, name, amenities, description), guests(name, language)")
    .eq("id", bookingId)
    .single();
  const roomData = (booking as Record<string, unknown>)?.rooms as { property_id: string; name: string; amenities: string[]; description: string | null } | null;
  const propertyId = roomData?.property_id;
  if (!propertyId) {
    return NextResponse.json({ error: "Invalid booking" }, { status: 404 });
  }

  // Plan gate + property fetch in parallel — neither depends on the other.
  const [conciergeGate, { data: property }] = await Promise.all([
    requireFeatureForProperty(propertyId, "ai_concierge"),
    supabase.from("properties").select("name, address, description, settings").eq("id", propertyId).single(),
  ]);

  // Plan gate: ai_concierge requires Business+
  // Returns a user-friendly reply rather than a raw 403 since this is guest-facing.
  if (conciergeGate) {
    return NextResponse.json({
      reply: "The AI concierge is not available for this property. Please contact your host directly.",
    });
  }

  const settings = (property?.settings || {}) as Record<string, unknown>;

  // Build FAQ knowledge base
  const faqItems = Array.isArray(settings.concierge_faq)
    ? (settings.concierge_faq as Array<{ q: string; a: string }>)
        .filter((f) => f.q && f.a)
        .map((f) => `Q: ${f.q}\nA: ${f.a}`)
        .join("\n\n")
    : "";

  // Build booking context from the already-fetched booking row
  let bookingContext = "";
  if (booking) {
    const guest = (booking as Record<string, unknown>).guests as { name: string; language: string | null } | null;
    const extras = Array.isArray(booking.extras) ? (booking.extras as Array<{ name: string }>).map((e) => e.name).join(", ") : "none";
    bookingContext = `
GUEST BOOKING:
Guest name: ${guest?.name || "Guest"}
Preferred language: ${guest?.language || "not specified"}
Booking ref: ${booking.booking_ref}
Room: ${roomData?.name || "Room"}
Room description: ${roomData?.description || "Comfortable room"}
Room amenities: ${roomData?.amenities?.join(", ") || "standard amenities"}
Check-in: ${booking.check_in}
Check-out: ${booking.check_out}
Booked extras: ${extras}`;
  }

  // D-11 (audit): booking context + conversation history are now passed as
  // MESSAGES, not folded into the system string — so the system prompt stays
  // stable per-property and its (large) prefix caches across every guest of
  // that property, instead of changing every turn (which gave ~0% cache hits).
  const priorTurns = (Array.isArray(conversationHistory) ? conversationHistory : [])
    .slice(-10) // Last 10 messages max
    .map((m: { role: string; text: string }) => ({
      role: m.role === "guest" ? ("user" as const) : ("assistant" as const),
      content: m.text,
    }));

  // C-04: Wi-Fi password is excluded from the AI system prompt.
  // Prompt injection can trivially extract any secrets placed here, and the
  // endpoint is publicly accessible. Guests obtain Wi-Fi details from their
  // signed guest guide link instead.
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
Host contact: Guests can reach the host through the messaging system on the guest guide page.
Emergency: ${settings.emergencyContact || "112"}

HOUSE RULES:
${settings.houseRules || "Standard rules apply"}

LOCAL AREA & RECOMMENDATIONS:
${settings.localTips || "Ask the host for local recommendations."}

${faqItems ? `FREQUENTLY ASKED QUESTIONS (use these for accurate answers):\n${faqItems}` : ""}

HOW TO ANSWER:

1. PROPERTY-SPECIFIC questions (check-in, house rules, booking details):
   → Use ONLY the property info above. Be precise.
   → If a guest asks for Wi-Fi details, tell them to check their guest guide link from the confirmation email.

2. LOCAL RECOMMENDATIONS (restaurants, attractions, transport, activities):
   → FIRST check the LOCAL AREA section above for host-recommended places.
   → If the guest asks for something NOT in the local tips (e.g. "seafood restaurant", "pharmacy", "gym"), use your general knowledge about the area around ${property?.address || "the property location"} to give helpful suggestions.
   → You know a lot about European cities and tourist areas. USE that knowledge.
   → Be honest: "The host recommends X, but I also know about Y which is nearby."
   → Give real place names, approximate distances, and practical tips.

3. GENERAL TRAVEL questions (weather, transport, customs, tipping):
   → Answer freely using your knowledge. You're a helpful local guide.

4. FAQ matches:
   → If the FAQ section has a matching question, use that answer (rephrase naturally).

NEVER DO:
- Never make up specific phone numbers or exact prices you don't know.
- Never say "ask the host" as your ONLY answer. Always try to help first, then add "but the host can confirm the details" if needed.
- Never refuse to answer a local recommendation question. You know about restaurants, museums, parks, beaches, and transport in most European locations.
- Never make up information about the property.`;

  // D-6: stream the reply so the guest sees the first tokens in ~hundreds of ms
  // instead of waiting 2-6s for the whole answer. The response is a plain-text
  // stream (text/plain); ConciergeChat reads the body incrementally. On a
  // pre-stream failure we return the same friendly fallback as plain text, so
  // the client's read path is identical for success and error.
  try {
    const result = aiProviderManager.streamText({
      feature: "concierge",
      propertyId,
      context: { bookingId, historyMessages: conversationHistory?.length ?? 0 },
      system: systemPrompt,
      enableCaching: true,
      // Booking context (if any) as a leading primer, then the real prior turns,
      // then the guest's current message — all AFTER the cached system prefix.
      messages: [
        ...(bookingContext
          ? [
              { role: "user" as const, content: `Here is my booking context:${bookingContext}` },
              { role: "assistant" as const, content: "Thanks — I have your booking details and I'm ready to help." },
            ]
          : []),
        ...priorTurns,
        { role: "user" as const, content: message },
      ],
      maxOutputTokens: 800,
    });

    return result.toTextStreamResponse();
  } catch {
    return new Response(
      "I'm sorry, the concierge is temporarily unavailable. Please contact your host directly.",
      { headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }
}
