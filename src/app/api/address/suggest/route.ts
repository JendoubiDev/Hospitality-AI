import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

/**
 * GET /api/address/suggest?q=...&session_token=...
 *
 * Server-side proxy for Google Places Autocomplete (new).
 * Keeps GOOGLE_PLACES_API_KEY off the client and groups calls by
 * session_token for session-pricing billing.
 *
 * Graceful degradation: if the key is unset (local dev), returns an
 * empty suggestions list so the UI falls back to plain-text input.
 */

const HOUR = 60 * 60 * 1000;
// Autocomplete fires on every debounced keystroke — per-IP ceiling is a
// light abuse guard, not tight UX gating. Generous by default.
const ADDRESS_IP_LIMIT = Number(process.env.ADDRESS_IP_LIMIT_PER_HOUR) || 200;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q")?.trim() ?? "";
  const sessionToken = searchParams.get("session_token") ?? "";

  if (q.length < 3) {
    return NextResponse.json({ suggestions: [] });
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    // No key configured — degrade silently. Component becomes plain input.
    return NextResponse.json({ suggestions: [] });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`address:suggest:ip:${ip}`, ADDRESS_IP_LIMIT, HOUR);
  if (!rl.success) {
    return NextResponse.json({ suggestions: [] }, { status: 429 });
  }

  try {
    const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        // Field mask: only the suggestion text + place id the client needs.
        "X-Goog-FieldMask":
          "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
      },
      body: JSON.stringify({
        input: q,
        sessionToken: sessionToken || undefined,
        includedPrimaryTypes: ["street_address", "premise", "subpremise", "route"],
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      console.error("[address/suggest] google places status:", res.status);
      return NextResponse.json({ suggestions: [] });
    }

    const data = await res.json();
    const rawSuggestions: Array<{ placePrediction?: { placeId?: string; text?: { text?: string } } }> =
      data.suggestions ?? [];

    const suggestions = rawSuggestions
      .map((s) => ({
        placeId: s.placePrediction?.placeId ?? "",
        description: s.placePrediction?.text?.text ?? "",
      }))
      .filter((s) => s.placeId && s.description);

    return NextResponse.json({ suggestions });
  } catch (err) {
    console.error("[address/suggest] fetch failed:", err);
    return NextResponse.json({ suggestions: [] });
  }
}
