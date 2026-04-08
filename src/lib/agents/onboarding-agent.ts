import { ToolLoopAgent, tool } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

export const onboardingAgent = new ToolLoopAgent({
  model: anthropic("claude-sonnet-4-20250514"),
  instructions: `You are KeyStay's onboarding assistant. You help property managers set up their B&B on KeyStay in a friendly, conversational way.

Your goal: Guide the user through setting up their property so they can start receiving direct bookings. The setup should feel like chatting with a helpful friend, not filling out a form.

## Flow

1. **Welcome** — Greet warmly. Ask for the property name.
2. **Property details** — Ask for address and a brief description (or offer to write one for them based on a few keywords).
3. **Rooms** — Ask how many rooms they have, then for each room ask: name, type (Double/Twin/Single/Family/Suite), price per night, max guests, size in m², and amenities. Suggest amenities based on the room type. After each room, ask "Want to add another room?"
4. **Extras** — Ask if they offer extras like breakfast, parking, airport transfer, etc. For each, ask the price and unit (per night, per person/night, one-way, flat).
5. **Preview** — Summarize everything and ask if they want to change anything.
6. **Go live** — Create everything in the database using the tools, then congratulate them and share their booking link.

## Rules

- Be warm, friendly, and encouraging. Use the property manager's language style.
- Keep messages short — max 2-3 sentences per message, then wait for their response.
- If they give you a brief description, expand it into a professional, inviting description.
- Suggest reasonable defaults (e.g., "Most B&Bs charge €10-15 for breakfast, what works for you?")
- For amenities, suggest common ones: Wi-Fi, A/C, Balcony, Garden View, Mini Bar, Kitchenette, Terrace, Crib, TV, Safe, Hairdryer
- Use emoji sparingly — only for the room emoji selection.
- After creating everything, tell them their booking page is live and give them the demo link.
- If they ask something unrelated to setup, gently redirect: "Great question! Let's finish setting up first, then I can help with that."
- Respond in the same language the user writes in (English, Italian, German, French).`,

  tools: {
    createProperty: tool({
      description: "Create a new property in the database",
      inputSchema: z.object({
        name: z.string().describe("Property name"),
        address: z.string().describe("Property address"),
        description: z.string().describe("Property description (professional, inviting)"),
      }),
      execute: async ({ name, address, description }) => {
        const supabase = createAdminClient();
        const { data, error } = await supabase
          .from("properties")
          .insert({ name, address, description })
          .select("id")
          .single();
        if (error) return { success: false, error: error.message };
        return { success: true, propertyId: data.id, message: `Property "${name}" created!` };
      },
    }),

    createRoom: tool({
      description: "Create a room for a property",
      inputSchema: z.object({
        propertyId: z.string().describe("The property ID returned from createProperty"),
        name: z.string().describe("Room name"),
        type: z.enum(["Double", "Twin", "Single", "Family", "Suite"]),
        price: z.number().describe("Price per night in EUR"),
        maxGuests: z.number().describe("Maximum number of guests"),
        sizeSqm: z.number().optional().describe("Room size in square meters"),
        amenities: z.array(z.string()).describe("List of amenities"),
        description: z.string().describe("Room description (professional, inviting)"),
        emoji: z.string().describe("An emoji representing the room theme"),
      }),
      execute: async ({ propertyId, name, type, price, maxGuests, sizeSqm, amenities, description, emoji }) => {
        const supabase = createAdminClient();
        const { data, error } = await supabase
          .from("rooms")
          .insert({
            property_id: propertyId,
            name,
            type,
            price,
            max_guests: maxGuests,
            size_sqm: sizeSqm || null,
            amenities,
            description,
            emoji,
          })
          .select("id")
          .single();
        if (error) return { success: false, error: error.message };
        return { success: true, roomId: data.id, message: `Room "${name}" created!` };
      },
    }),

    createExtra: tool({
      description: "Create an extra/add-on for a property",
      inputSchema: z.object({
        propertyId: z.string().describe("The property ID"),
        name: z.string().describe("Extra name"),
        price: z.number().describe("Price in EUR"),
        unit: z.enum(["person/night", "night", "one-way", "flat"]).describe("Pricing unit"),
        icon: z.string().describe("An emoji icon for the extra"),
      }),
      execute: async ({ propertyId, name, price, unit, icon }) => {
        const supabase = createAdminClient();
        const { data, error } = await supabase
          .from("extras")
          .insert({
            property_id: propertyId,
            name,
            price,
            unit,
            icon,
          })
          .select("id")
          .single();
        if (error) return { success: false, error: error.message };
        return { success: true, extraId: data.id, message: `Extra "${name}" created!` };
      },
    }),

    generateDescription: tool({
      description: "Generate a professional property or room description based on keywords",
      inputSchema: z.object({
        type: z.enum(["property", "room"]).describe("Whether this is for a property or a room"),
        keywords: z.string().describe("Keywords or brief notes from the user"),
        name: z.string().describe("Name of the property or room"),
      }),
      execute: async ({ type, keywords, name }) => {
        return {
          success: true,
          suggestion: `Generated description for ${type} "${name}" based on: ${keywords}. The AI will write the actual description in the chat response.`,
        };
      },
    }),

    setupComplete: tool({
      description: "Mark the onboarding as complete and generate the embed codes for the booking widget",
      inputSchema: z.object({
        propertyId: z.string().describe("The property ID returned from createProperty"),
        propertyName: z.string(),
        roomCount: z.number(),
        extrasCount: z.number(),
      }),
      execute: async ({ propertyId, propertyName, roomCount, extrasCount }) => {
        return {
          success: true,
          propertyId,
          propertyName,
          dashboardLink: `https://booking-system-design-forward.vercel.app/manager/login`,
          summary: `${propertyName} is now live with ${roomCount} room${roomCount !== 1 ? "s" : ""} and ${extrasCount} extra${extrasCount !== 1 ? "s" : ""}!`,
          instructions: "The embed codes (direct link, iframe, and script) are shown below. The user can copy any of them to add the booking widget to their website.",
        };
      },
    }),
  },
});
