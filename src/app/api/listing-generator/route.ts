import { NextRequest, NextResponse } from "next/server";
import { aiProviderManager } from "@/lib/ai/provider-manager";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { requireFeature } from "@/lib/plans/server";
import { rateLimit } from "@/lib/rate-limit";
import { getProperty } from "@/lib/supabase/get-property-id";
import {
  buildSystemPrompt,
  buildUserPrompt,
  type Platform,
  type PropertyData,
  type ListingContent,
} from "@/lib/listing/templates";

export const maxDuration = 60;

const VALID_PLATFORMS: Platform[] = ["booking", "airbnb"];

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    // B-5 (audit): this AI endpoint had no rate limit — cap per-user calls so a
    // Pro account can't drive unbounded Anthropic spend.
    const rl = await rateLimit(`listing-gen:${auth.user.id}`, 20, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    // Plan gate: ai_listing requires Pro+
    const gate = await requireFeature("ai_listing");
    if (gate) return gate;

    const activeProperty = await getProperty();
    const body = await request.json();
    const platform = body.platform as Platform;
    if (!platform || !VALID_PLATFORMS.includes(platform)) {
      return NextResponse.json({ error: "Invalid platform. Use 'booking' or 'airbnb'." }, { status: 400 });
    }

    // Fetch the active property. Using limit(1) here can leak content between
    // properties when an owner switches between multiple properties.
    const { data: property, error: propError } = await supabase
      .from("properties")
      .select("*")
      .eq("id", activeProperty.id)
      .single();

    if (propError || !property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    // Fetch rooms
    const { data: rooms } = await supabase
      .from("rooms")
      .select("name, type, price, max_guests, size_sqm, amenities, description, photos")
      .eq("property_id", property.id)
      .eq("active", true)
      .order("name");

    const propertyData: PropertyData = {
      name: property.name,
      address: property.address,
      currency: (property as Record<string, unknown>).currency as string | undefined,
      description: property.description || "",
      photos: property.photos || [],
      settings: property.settings || {},
      rooms: (rooms || []).map((r) => ({
        name: r.name,
        type: r.type || "Double",
        price: r.price,
        max_guests: r.max_guests,
        size_sqm: r.size_sqm,
        amenities: r.amenities || [],
        description: r.description,
        photos: r.photos || [],
      })),
    };

    const systemPrompt = buildSystemPrompt(platform);
    const userPrompt = buildUserPrompt(propertyData);

    // B-5 (audit): this route called generateText()/anthropic() directly,
    // bypassing the shared provider manager — no retry, no timeout, no usage
    // logging, and no fallback wiring alongside every other AI feature.
    const { text } = await aiProviderManager.generateText({
      feature: "listing-generator",
      userId: auth.user.id,
      propertyId: property.id,
      system: systemPrompt,
      prompt: userPrompt,
      temperature: 0.7,
    });

    // Parse AI response as JSON
    let listing: ListingContent;
    try {
      // Extract JSON from possible markdown code blocks
      const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, text];
      const parsed = JSON.parse(jsonMatch[1]!.trim());
      listing = { platform, ...parsed };
    } catch {
      return NextResponse.json({ error: "Failed to parse AI response", raw: text }, { status: 500 });
    }

    return NextResponse.json(listing);
  } catch (err) {
    console.error("[api/listing-generator POST]", err);
    return NextResponse.json(
      { error: "Listing generation failed" },
      { status: 500 }
    );
  }
}
