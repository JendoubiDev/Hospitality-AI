import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse } from "@/lib/api-error";
import { z } from "zod";
import { resend } from "@/lib/email/resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { notifySlack } from "@/lib/slack";
import { rateLimit } from "@/lib/rate-limit";

const partnerSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  website: z.string().max(500).optional().default(""),
});

function generateRefCode(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
  const rand = randomBytes(2).toString("hex");
  return `${slug}${rand}`;
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = await rateLimit(`partner-register:${ip}`, 5, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const parsed = partnerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { name, email, website } = parsed.data;
    const supabase = createAdminClient();
    const refCode = generateRefCode(name);
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

    // Check if already registered
    const { data: existing } = await supabase
      .from("partners")
      .select("ref_code")
      .eq("email", email)
      .single();

    if (existing) {
      return NextResponse.json({ error: "This email is already registered as a partner." }, { status: 409 });
    }

    // Create partner
    const { data: partner, error } = await supabase
      .from("partners")
      .insert({ name, email, website, ref_code: refCode })
      .select("id, ref_code")
      .single();

    if (error) return dbErrorResponse(error, "partners/register");

    // Send welcome email with referral link
    if (resend) {
      const referralLink = `${baseUrl}/signup?ref=${refCode}`;
      const safeName = escapeHtml(name);

      await resend.emails.send({
        from: "Bedly Partners <partners@bedly.io>",
        to: email,
        subject: "Welcome to the Bedly Partner Program!",
        html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f5f0e8;font-family:'DM Sans',system-ui,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
    <div style="background:hsl(349,100%,44%);padding:32px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;">Welcome to Bedly Partners</h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">Earn 20% for every B&B you refer</p>
    </div>
    <div style="padding:32px;">
      <p style="margin:0 0 16px;font-size:16px;color:#222;">Hi ${safeName},</p>
      <p style="margin:0 0 24px;font-size:15px;color:#555;line-height:1.6;">
        Welcome to the Bedly Partner Program! Share your unique referral link below with B&B owners. You'll earn 20% of their monthly subscription for 12 months.
      </p>
      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Your referral link</p>
        <p style="margin:0;font-size:14px;font-weight:600;color:#222;word-break:break-all;">${referralLink}</p>
      </div>
      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Potential earnings</p>
        <p style="margin:0;font-size:14px;color:#222;">5 Pro referrals = <strong>€348/year</strong></p>
        <p style="margin:0;font-size:14px;color:#222;">10 Pro referrals = <strong>€696/year</strong></p>
      </div>
      <div style="text-align:center;">
        <a href="${referralLink}" style="display:inline-block;background:hsl(349,100%,44%);color:#fff;font-size:15px;font-weight:600;padding:14px 32px;border-radius:999px;text-decoration:none;">
          Copy your link
        </a>
      </div>
    </div>
    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">Powered by Bedly</p>
    </div>
  </div>
</body>
</html>`.trim(),
      });
    }

    notifySlack(`New partner: ${name} (${email})`, "partner");

    return NextResponse.json({ success: true, refCode: partner.ref_code });
  } catch (err) {
    console.error("[api/partners/register]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
