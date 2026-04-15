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

  const { message, bookingId } = parsed.data;

  const supabase = await createApiClient();

  // Fetch property info for context
  const { data: property } = await supabase
    .from("properties")
    .select("name, address, description, settings")
    .limit(1)
    .single();

  const settings = (property?.settings || {}) as Record<string, unknown>;

  // Fetch booking info if provided
  let bookingContext = "";
  if (bookingId) {
    const { data: booking } = await supabase
      .from("bookings")
      .select("booking_ref, check_in, check_out, rooms(name, amenities), guests(name)")
      .eq("id", bookingId)
      .single();

    if (booking) {
      const room = (booking as Record<string, unknown>).rooms as { name: string; amenities: string[] } | null;
      const guest = (booking as Record<string, unknown>).guests as { name: string } | null;
      bookingContext = `
Guest: ${guest?.name || "Guest"}
Booking: ${booking.booking_ref}
Room: ${room?.name || "Room"} (amenities: ${room?.amenities?.join(", ") || "standard"})
Check-in: ${booking.check_in}
Check-out: ${booking.check_out}`;
    }
  }

  // C-04: Wi-Fi password is excluded from the AI system prompt.
  // Prompt injection can trivially extract any secrets placed here, and the
  // endpoint is publicly accessible. Guests obtain Wi-Fi details from their
  // signed guest guide link instead.
  const systemPrompt = `You are the AI concierge for ${property?.name || "the property"}.
You help guests with questions about their stay, the property, and the local area.
Be warm, helpful, and concise. Answer in the same language the guest writes in.

PROPERTY INFO:
Name: ${property?.name || ""}
Address: ${property?.address || ""}
Description: ${property?.description || ""}
Check-in time: ${settings.checkInTime || "15:00"}
Check-out time: ${settings.checkOutTime || "11:00"}
House rules: ${settings.houseRules || "Standard rules apply"}
Local tips: ${settings.localTips || "Ask us for recommendations!"}
Host phone: ${settings.hostPhone || ""}
Emergency: ${settings.emergencyContact || "112"}
${bookingContext}

RULES:
- Only answer questions related to the property, the stay, or the local area
- If a guest asks for Wi-Fi details, tell them to check their guest guide link from the confirmation email
- If you don't know something specific, suggest the guest contact the host
- Keep responses short (2-3 sentences max)
- Be friendly and use the guest's name if available
- Never make up information about the property`;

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
        max_tokens: 300,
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
