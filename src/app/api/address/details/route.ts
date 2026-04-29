import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

/**
 * GET /api/address/details?place_id=...&session_token=...
 *
 * Server-side proxy for Google Places Details (new).
 * Resolves a place_id into the full address, address components, and
 * country code. Used by /setup when the wizard needs structured parts
 * (country for Stripe Connect account creation, separate city/zip for
 * display) after the user picks a suggestion.
 *
 * Today's consumer (#TODO follow-up with Ali) doesn't persist these
 * fields yet — the migration that adds address_country / address_place_id
 * columns is out-of-scope for the MVP. This route still exists so the FE
 * can call it on select and the payload shape is locked in.
 */

const HOUR = 60 * 60 * 1000;
const ADDRESS_IP_LIMIT = Number(process.env.ADDRESS_IP_LIMIT_PER_HOUR) || 200;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const placeId = searchParams.get("place_id")?.trim() ?? "";
  const sessionToken = searchParams.get("session_token") ?? "";

  if (!placeId) {
    return NextResponse.json({ error: "place_id required" }, { status: 400 });
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "address lookup unavailable" }, { status: 503 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`address:details:ip:${ip}`, ADDRESS_IP_LIMIT, HOUR);
  if (!rl.success) {
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  }

  try {
    const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
    if (sessionToken) url.searchParams.set("sessionToken", sessionToken);

    const res = await fetch(url, {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "id,formattedAddress,addressComponents,location",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      console.error("[address/details] google places status:", res.status);
      return NextResponse.json({ error: "lookup failed" }, { status: 502 });
    }

    const data = await res.json();
    type Component = {
      shortText?: string;
      longText?: string;
      types?: string[];
    };
    const components: Component[] = data.addressComponents ?? [];
    const country = components.find((c) => c.types?.includes("country"));

    return NextResponse.json({
      placeId: data.id ?? placeId,
      formattedAddress: data.formattedAddress ?? "",
      countryCode: country?.shortText ?? null,
      components,
      location: data.location ?? null,
    });
  } catch (err) {
    console.error("[address/details] fetch failed:", err);
    return NextResponse.json({ error: "lookup failed" }, { status: 502 });
  }
}
