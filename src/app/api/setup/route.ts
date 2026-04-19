import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { resend } from "@/lib/email/resend";
import { setupSchema } from "@/lib/validations";
import { escapeHtml } from "@/lib/utils/html-escape";
import { notifySlack } from "@/lib/slack";
import { rateLimit } from "@/lib/rate-limit";

function generatePassword(): string {
  return crypto.randomBytes(16).toString("base64url");
}

export async function POST(request: NextRequest) {
  try {
    // Rate limit: max 3 setup requests per hour per IP
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = rateLimit(`setup:${ip}`, 3, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const body = await request.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { propertyName, address, email, description, rooms, extras } = parsed.data;
    const supabase = createAdminClient();

    // 1. Create property
    const { data: property, error: propError } = await supabase
      .from("properties")
      .insert({ name: propertyName, address, description })
      .select("id")
      .single();

    if (propError || !property) {
      return NextResponse.json({ error: propError?.message || "Failed to create property" }, { status: 500 });
    }

    // 2. Create rooms
    const roomsSummary: { name: string; type: string; price: number }[] = [];
    for (const room of rooms) {
      const price = Number(room.price);
      await supabase.from("rooms").insert({
        property_id: property.id,
        name: room.name,
        type: room.type,
        price,
        max_guests: Number(room.maxGuests) || 2,
        size_sqm: Number(room.sizeSqm) || null,
        amenities: (room.amenities || "").split(",").map((a: string) => a.trim()).filter(Boolean),
        description: room.description || null,
        photos: room.photos || [],
      });
      roomsSummary.push({ name: room.name, type: room.type, price });
    }

    // 3. Create extras
    const extrasSummary: { name: string; price: number }[] = [];
    for (const extra of extras) {
      const price = Number(extra.price);
      await supabase.from("extras").insert({
        property_id: property.id,
        name: extra.name,
        price,
        unit: extra.unit,
        icon: extra.icon || "🎁",
      });
      extrasSummary.push({ name: extra.name, price });
    }

    // 4. Create user account (if email provided)
    let emailSent = false;
    if (email) {
      const password = generatePassword();

      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { role: "manager" },
      });

      if (!authError && authData.user) {
        // Link property to user — populate both top-level column (fast path)
        // and JSONB field for backward compatibility.
        await supabase
          .from("properties")
          .update({
            owner_user_id: authData.user.id,
            settings: { ...((property as { settings?: Record<string, unknown> }).settings || {}), owner_user_id: authData.user.id },
          })
          .eq("id", property.id);

        // Send welcome email
        if (resend) {
          const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

          const roomsHtml = roomsSummary.map(r =>
            `<tr><td style="padding:6px 0;color:#222;">${escapeHtml(r.name)}</td><td style="padding:6px 0;color:#888;">${escapeHtml(r.type)}</td><td style="padding:6px 0;color:#222;text-align:right;font-weight:600;">€${r.price}/night</td></tr>`
          ).join("");

          const extrasHtml = extrasSummary.length > 0
            ? `<div style="margin-top:16px;">
                <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Extras</p>
                ${extrasSummary.map(e => `<p style="margin:0;font-size:14px;color:#222;">${escapeHtml(e.name)} — €${e.price}</p>`).join("")}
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
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">${escapeHtml(propertyName)} is now live</p>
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
        <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:#222;">${escapeHtml(propertyName)}</p>
        <p style="margin:0;font-size:14px;color:#888;">${rooms.length} room${rooms.length !== 1 ? "s" : ""} · ${extras.length} extra${extras.length !== 1 ? "s" : ""}</p>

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
        <a href="${baseUrl}/book/${property.id}" style="font-size:14px;color:hsl(349,100%,44%);text-decoration:underline;">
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

          emailSent = true;
        }
      }
    }

    notifySlack(`New signup: ${propertyName} (${email || "no email"})`, "signup");

    return NextResponse.json({ success: true, propertyId: property.id, emailSent });
  } catch (err) {
    console.error("[api/setup POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
