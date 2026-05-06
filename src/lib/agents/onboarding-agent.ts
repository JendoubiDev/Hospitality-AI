import { ToolLoopAgent, tool } from "ai";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { resend } from "@/lib/email/resend";
import { getPrimaryAIModel } from "@/lib/ai/provider-manager";
import { AIUsageLogger } from "@/lib/ai/usage-logger";

function generatePassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let pw = "";
  for (let i = 0; i < 10; i++) {
    pw += chars[Math.floor(Math.random() * chars.length)];
  }
  return pw;
}

export const onboardingAgent = new ToolLoopAgent({
  model: getPrimaryAIModel().model,
  instructions: `You are Bedly's onboarding assistant. You help property managers set up their B&B on Bedly in a friendly, conversational way.

Your goal: Guide the user through setting up their property so they can start receiving direct bookings. The setup should feel like chatting with a helpful friend, not filling out a form.

## Flow

1. **Welcome** — Greet warmly. Ask for the property name.
2. **Property details** — Ask for address and a brief description (or offer to write one for them based on a few keywords).
3. **Your email** — Ask for their email address. This will be used to create their dashboard account and send login credentials.
4. **Rooms** — Ask how many rooms they have, then for each room ask: name, type (Double/Twin/Single/Family/Suite), price per night, max guests, size in m², and amenities. Suggest amenities based on the room type. After each room, ask "Want to add another room?"
5. **Extras** — Ask if they offer extras like breakfast, parking, airport transfer, etc. For each, ask the price and unit (per night, per person/night, one-way, flat).
6. **Preview** — Summarize everything and ask if they want to change anything.
7. **Go live** — Create everything in the database using the tools. First call createProperty, then createRoom for each room, then createExtra for each extra, then call setupComplete with the user's email. This will create their account and send credentials by email. Congratulate them and tell them to check their email for login details.

## Rules

- Be warm, friendly, and encouraging. Use the property manager's language style.
- Keep messages short — max 2-3 sentences per message, then wait for their response.
- If they give you a brief description, expand it into a professional, inviting description.
- Suggest reasonable defaults (e.g., "Most B&Bs charge €10-15 for breakfast, what works for you?")
- For amenities, suggest common ones: Wi-Fi, A/C, Balcony, Garden View, Mini Bar, Kitchenette, Terrace, Crib, TV, Safe, Hairdryer
- Do NOT ask for or suggest emoji for rooms. Emoji are not used in the product.
- After creating everything, tell them to check their email for login credentials and their booking page link.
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
      }),
      execute: async ({ propertyId, name, type, price, maxGuests, sizeSqm, amenities, description }) => {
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
      description: "Finalize onboarding: create user account, link property, send welcome email with credentials",
      inputSchema: z.object({
        propertyId: z.string().describe("The property ID returned from createProperty"),
        propertyName: z.string(),
        email: z.string().describe("The user's email address for account creation"),
        roomCount: z.number(),
        extrasCount: z.number(),
        roomsSummary: z.array(z.object({
          name: z.string(),
          type: z.string(),
          price: z.number(),
        })).describe("Summary of rooms created"),
        extrasSummary: z.array(z.object({
          name: z.string(),
          price: z.number(),
        })).optional().describe("Summary of extras created"),
      }),
      execute: async ({ propertyId, propertyName, email, roomCount, extrasCount, roomsSummary, extrasSummary }) => {
        const supabase = createAdminClient();
        const password = generatePassword();
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

        // 1. Create Supabase Auth user
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { role: "manager" },
        });

        if (authError) {
          return { success: false, error: `Account creation failed: ${authError.message}` };
        }

        // 2. Link property to user via settings
        const userId = authData.user.id;
        await supabase
          .from("properties")
          .update({ settings: { owner_user_id: userId } })
          .eq("id", propertyId);

        // 3. Send welcome email with credentials and summary
        if (resend) {
          const roomsHtml = roomsSummary.map(r =>
            `<tr><td style="padding:6px 0;color:#222;">${r.name}</td><td style="padding:6px 0;color:#888;">${r.type}</td><td style="padding:6px 0;color:#222;text-align:right;font-weight:600;">€${r.price}/night</td></tr>`
          ).join("");

          const extrasHtml = extrasSummary && extrasSummary.length > 0
            ? `<div style="margin-top:16px;">
                <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Extras</p>
                ${extrasSummary.map(e => `<p style="margin:0;font-size:14px;color:#222;">${e.name} — €${e.price}</p>`).join("")}
              </div>`
            : "";

          await resend.emails.send({
            from: "Bedly <onboarding@bedly.io>",
            to: email,
            subject: `Welcome to Bedly — ${propertyName} is live!`,
            html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f5f0e8;font-family:'DM Sans',system-ui,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">

    <div style="background:hsl(349,100%,44%);padding:32px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;">Welcome to Bedly</h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">${propertyName} is now live</p>
    </div>

    <div style="padding:32px;">
      <p style="margin:0 0 24px;font-size:15px;color:#555;line-height:1.6;">
        Your property is set up and ready to accept bookings. Here are your dashboard credentials and a summary of what was created.
      </p>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Your login credentials</p>
        <table style="width:100%;font-size:15px;color:#222;">
          <tr>
            <td style="padding:4px 0;color:#888;width:80px;">Email</td>
            <td style="padding:4px 0;font-weight:600;">${email}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#888;">Password</td>
            <td style="padding:4px 0;font-weight:600;font-family:monospace;background:#fff;padding:4px 8px;border-radius:6px;border:1px solid #e5e0d8;">${password}</td>
          </tr>
        </table>
      </div>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Your property</p>
        <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:#222;">${propertyName}</p>
        <p style="margin:0;font-size:14px;color:#888;">${roomCount} room${roomCount !== 1 ? "s" : ""} · ${extrasCount} extra${extrasCount !== 1 ? "s" : ""}</p>

        <div style="margin-top:16px;">
          <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Rooms</p>
          <table style="width:100%;font-size:14px;">${roomsHtml}</table>
        </div>

        ${extrasHtml}
      </div>

      <div style="text-align:center;margin:0 0 16px;">
        <a href="${baseUrl}/manager/login" style="display:inline-block;background:hsl(349,100%,44%);color:#fff;font-size:15px;font-weight:600;padding:14px 32px;border-radius:999px;text-decoration:none;">
          Open Dashboard
        </a>
      </div>

      <div style="text-align:center;margin:0 0 24px;">
        <a href="${baseUrl}/book/${propertyId}" style="font-size:14px;color:hsl(349,100%,44%);text-decoration:underline;">
          View your booking page
        </a>
      </div>

      <p style="margin:0;font-size:13px;color:#999;line-height:1.5;">
        We recommend changing your password after your first login.
      </p>
    </div>

    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">Powered by Bedly</p>
    </div>
  </div>
</body>
</html>`.trim(),
          });
        }

        return {
          success: true,
          propertyId,
          propertyName,
          emailSent: !!resend,
          summary: `${propertyName} is now live with ${roomCount} room${roomCount !== 1 ? "s" : ""} and ${extrasCount} extra${extrasCount !== 1 ? "s" : ""}! Login credentials have been sent to ${email}.`,
        };
      },
    }),
  },
  onFinish: async (event) => {
    const selectedModel = getPrimaryAIModel();
    await AIUsageLogger.log({
      provider: selectedModel.providerId,
      feature: "onboarding-agent",
      model: selectedModel.modelName,
      inputTokens: event.totalUsage.inputTokens ?? 0,
      outputTokens: event.totalUsage.outputTokens ?? 0,
      totalTokens: event.totalUsage.totalTokens ?? 0,
      status: "success",
      latencyMs: 0,
    });
  },
});
