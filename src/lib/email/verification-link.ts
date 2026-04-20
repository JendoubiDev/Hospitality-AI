import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";

export async function sendVerificationLink(data: {
  guestName: string;
  guestEmail: string;
  token: string;
  propertyName: string;
  roomName: string;
  checkIn: string;
}) {
  if (!resend) return;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const verifyUrl = `${baseUrl}/verify/${encodeURIComponent(data.token)}`;

  const safePropertyName = escapeHtml(data.propertyName);
  const safeFirstName = escapeHtml(data.guestName.split(" ")[0] || "Guest");
  const safeRoomName = escapeHtml(data.roomName);
  const safeCheckIn = escapeHtml(data.checkIn);

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safePropertyName}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">Document Verification</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">🔐</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">Verify Your Identity</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">
          Required for check-in at ${safePropertyName}
        </p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">
          Hi ${safeFirstName},
        </p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          To complete your check-in for <strong>${safeRoomName}</strong> on <strong>${safeCheckIn}</strong>,
          we need you to verify your identity. It takes less than 60 seconds.
        </p>

        <div style="margin:24px 0">
          <a href="${verifyUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            Verify Now
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            <strong>What you'll need:</strong><br>
            → A valid ID (passport, ID card, or driving license)<br>
            → Your phone camera<br>
            → 60 seconds of your time
          </p>
        </div>

        <p style="font-size:12px;color:#999;margin:16px 0 0;line-height:1.5">
          🔒 Your data is encrypted and will be automatically deleted after your stay.
          We comply with GDPR regulations.
        </p>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${safePropertyName}</p>
    </div>
  </div>
</body>
</html>`;

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <security@bedly.io>`,
    to: data.guestEmail,
    subject: `Verify your identity for check-in — ${data.propertyName}`,
    html,
  });
}
