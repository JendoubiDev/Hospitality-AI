import { NextRequest, NextResponse } from "next/server";
import { aiGenerateSchema } from "@/lib/validations";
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
    // Returns null (allow) during setup phase when no property exists yet.
    const gate = await requireFeature("ai_replies");
    if (gate) return gate;

    const body = await request.json();
    const parsed = aiGenerateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { type, context } = parsed.data;

    // Accept both the BE's old keys (propertyName/propertyAddress) and the
    // FE's actual payload shape (name/address). The setup wizard sends
    // `{ name, address }` at setup/page.tsx:218, but the BE used to only read
    // `propertyName`/`propertyAddress` and fall back to the literal strings
    // "Your Property" / "Europe" when they were absent — hence the #53
    // regression where AI-generated descriptions said "Welcome to Your
    // Property, a charming retreat nestled in the heart of Europe".
    // Making the BE tolerant of both key pairs is safer than coordinating
    // a FE rename since other callers might already rely on the old shape.
    let propertyName = String(
      context.propertyName || context.name || ""
    ).trim();
    let propertyAddress = String(
      context.propertyAddress || context.address || ""
    ).trim();
    let activePropertyId: string | null = null;

    // Only fetch property info for the prompts that actually reference it.
    // During initial /setup the host has no property yet so getProperty()
    // throws — skip it for types that don't need property context.
    const needsProperty = type === "description" || type === "roomDescription" || type === "suggestPrice";
    if (needsProperty) {
      try {
        const property = await getProperty();
        activePropertyId = property.id;
        // Only use the DB values when context didn't supply them —
        // the setup wizard submits the just-typed values before they
        // hit the DB, so context should win there.
        if (!propertyName && property.name) propertyName = property.name;
        if (!propertyAddress && property.address) propertyAddress = property.address;
      } catch {
        // No property yet (setup wizard): fall back to context or defaults above.
      }
    }

    // If we need property context for this prompt and neither the client
    // nor the DB produced any, refuse. Generating "Welcome to Your
    // Property" text is worse than a 400 the FE can retry after the user
    // fills in the name.
    if (needsProperty && type === "description" && (!propertyName || !propertyAddress)) {
      return NextResponse.json(
        { error: "Property name and address are required to generate a description." },
        { status: 400 }
      );
    }

    // Defensive defaults for prompts that still reference the variables but
    // don't hard-require them (e.g. roomDescription doesn't need the
    // property name to be useful; suggestPrice uses address as a soft hint).
    if (!propertyName) propertyName = "the property";
    if (!propertyAddress) propertyAddress = "Europe";

    const roomName = String(context.name || "").slice(0, 200);
    const roomType = String(context.type || "Double").slice(0, 50);
    const roomSize = String(context.sizeSqm || 25).slice(0, 10);
    const maxGuests = String(context.maxGuests || 2).slice(0, 5);
    const amenities = String(context.amenities || "Wi-Fi").slice(0, 500);

    const prompts: Record<string, string> = {
      description: `Write a short, inviting description (2-3 sentences) for a hospitality property called "${propertyName}" located at "${propertyAddress}". Make it warm and appealing to travelers. Do not use quotes. Respond with ONLY the description text, nothing else.`,
      roomDescription: `Write a short, inviting description (1-2 sentences) for a hotel room called "${roomName}" which is a ${roomType} room, ${roomSize}m², max ${maxGuests} guests, with amenities: ${amenities}. Make it appealing. Respond with ONLY the description text.`,
      suggestAmenities: `Suggest 6-8 common amenities for a ${roomType} hotel room that is ${roomSize}m². Return ONLY a comma-separated list like: Wi-Fi, A/C, TV, Mini Bar. No other text.`,
      suggestPrice: `Suggest a fair nightly price in EUR for a ${roomType} hotel room, ${roomSize}m², with amenities: ${amenities}, located in ${propertyAddress}. Consider it's a small B&B. Return ONLY a number like: 85. No currency symbol, no other text.`,
      suggestExtras: `Suggest 4-5 common extras/add-ons for a small B&B with pricing. Return ONLY a JSON array (no code fences, no prose) like: [{"name":"Breakfast","price":12,"unit":"person/night","icon":"🥐"},{"name":"Parking","price":8,"unit":"night","icon":"🅿️"}]. Valid units: person/night, night, one-way, flat.`,
    };

    const prompt = prompts[type];
    if (!prompt) return NextResponse.json({ error: "Unknown type" }, { status: 400 });

    const result = await aiProviderManager.generateText({
      feature: `ai-generate:${type}`,
      userId: user.id,
      propertyId: activePropertyId,
      context: { type },
      prompt,
    });
    return NextResponse.json({ result: result.text?.trim() ?? "" });
  } catch (err) {
    console.error("[api/ai-generate POST]", err);
    return NextResponse.json({ error: "AI generation failed" }, { status: 500 });
  }
}
