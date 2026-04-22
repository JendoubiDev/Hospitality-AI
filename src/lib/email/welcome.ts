import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";

interface WelcomeData {
  email: string;
  fullName?: string;
}

export async function sendWelcomeEmail(data: WelcomeData) {
  if (!resend) return;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const setupUrl = `${baseUrl}/setup`;
  const firstName = data.fullName?.split(" ")[0] || "there";
  const safeFirstName = escapeHtml(firstName);

  await resend.emails.send({
    from: "Bedly <hello@bedly.io>",
    to: data.email,
    subject: "Welcome to Bedly",
    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#f5f0e8;font-family:'DM Sans',system-ui,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">

    <div style="background:#222;padding:32px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:24px;font-weight:800;">Bedly</h1>
      <p style="margin:8px 0 0;color:#999;font-size:14px;">Booking, simplified.</p>
    </div>

    <div style="padding:32px;">
      <p style="margin:0 0 16px;font-size:18px;color:#222;font-weight:600;">Welcome, ${safeFirstName} 👋</p>

      <p style="margin:0 0 20px;font-size:15px;color:#555;line-height:1.6;">
        Your Bedly account is ready. The next step is setting up your first
        property — it takes about 15 minutes and you'll be live with a
        beautiful booking page at the end.
      </p>

      <div style="text-align:center;margin:24px 0;">
        <a href="${setupUrl}" style="display:inline-block;background:#FF385C;color:#fff;font-size:15px;font-weight:700;padding:14px 32px;border-radius:999px;text-decoration:none;">
          Set up your property
        </a>
      </div>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:24px 0;">
        <p style="margin:0 0 10px;font-size:14px;font-weight:600;color:#222;">What you'll do next:</p>
        <ul style="margin:0;padding-left:20px;font-size:14px;color:#555;line-height:1.8;">
          <li>Add your property details</li>
          <li>Create rooms with photos and pricing</li>
          <li>Configure extras (breakfast, parking, etc.)</li>
          <li>Share your booking link with guests</li>
        </ul>
      </div>

      <p style="margin:24px 0 0;font-size:13px;color:#999;line-height:1.5;">
        Need a hand? Just reply to this email — we read every message.
      </p>
    </div>

    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">
        Bedly — hello@bedly.io
      </p>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}
