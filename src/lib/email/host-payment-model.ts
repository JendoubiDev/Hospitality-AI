import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";

interface HostPaymentModelData {
  email: string;
  hostName?: string;
  propertyName?: string;
}

export async function sendHostPaymentModelEmail(data: HostPaymentModelData) {
  if (!resend) return;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const billingUrl = `${baseUrl}/manager/settings/billing`;
  const firstName = data.hostName?.split(" ")[0] || "there";
  const safeFirstName = escapeHtml(firstName);
  const safeProperty = escapeHtml(data.propertyName || "your property");

  await resend.emails.send({
    from: "Bedly <hello@bedly.io>",
    to: data.email,
    subject: "How payments work on Bedly",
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
      <p style="margin:0 0 16px;font-size:18px;color:#222;font-weight:600;">Hi ${safeFirstName},</p>

      <p style="margin:0 0 16px;font-size:15px;color:#555;line-height:1.6;">
        A quick note about how guest payments work on Bedly &mdash; we want this to be
        clear from day one.
      </p>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:20px 0;">
        <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#222;">
          You get paid directly. Bedly never holds your money.
        </p>
        <p style="margin:0;font-size:14px;color:#555;line-height:1.6;">
          When a guest books ${safeProperty}, the payment goes straight from their card
          to your connected Stripe account &mdash; in your currency, on your timeline.
          No middleman, no payout delays from us, no hidden booking fees.
        </p>
      </div>

      <p style="margin:20px 0 8px;font-size:14px;font-weight:600;color:#222;">What that means in practice</p>
      <ul style="margin:0 0 20px;padding-left:20px;font-size:14px;color:#555;line-height:1.8;">
        <li><strong>Stripe fees</strong> (typically 1.4% + &euro;0.25 in the EU) come out of each booking, not on top of it</li>
        <li><strong>Refunds, chargebacks and disputes</strong> are managed from your Stripe Dashboard &mdash; we give you the tools, you keep the control</li>
        <li><strong>VAT and local taxes</strong> are your responsibility, as they would be with any direct booking</li>
        <li><strong>Bedly charges only your monthly subscription</strong> &mdash; never a per-booking fee</li>
      </ul>

      <div style="text-align:center;margin:24px 0;">
        <a href="${billingUrl}" style="display:inline-block;background:#FF385C;color:#fff;font-size:15px;font-weight:700;padding:14px 32px;border-radius:999px;text-decoration:none;">
          Open billing settings
        </a>
      </div>

      <p style="margin:24px 0 0;font-size:13px;color:#999;line-height:1.5;">
        If something here is unclear, just reply to this email &mdash; we read every message.
        The full details live in our <a href="${baseUrl}/terms" style="color:#FF385C;text-decoration:none;">Terms of Service</a>, section 4.
      </p>
    </div>

    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">
        Bedly &mdash; hello@bedly.io
      </p>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}
