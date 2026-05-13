import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";

/**
 * Per-guest document upload link — sent post-booking to every adult on
 * the manifest (booker + accompanying adults). The token already
 * includes the booking_guest binding so we don't need any extra
 * context in the URL.
 *
 * English-only for v1 — locale wiring lives in #195 Phase 3 alongside
 * the i18n sweep across all booking emails.
 */
export async function sendGuestDocLink(data: {
  guestName: string;
  guestEmail: string;
  token: string;
  propertyName: string;
  checkIn: string;
  isBooker: boolean;
}) {
  if (!resend) return;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const url = `${baseUrl}/guest-doc/${encodeURIComponent(data.token)}`;

  const safeProperty = escapeHtml(data.propertyName);
  const safeFirst = escapeHtml(data.guestName.split(" ")[0] || "Guest");
  const safeCheckIn = escapeHtml(data.checkIn);

  const subject = data.isBooker
    ? `Confirm your stay at ${data.propertyName} — ID upload`
    : `${data.propertyName} needs your ID — quick upload`;

  const intro = data.isBooker
    ? `Thanks for booking at ${safeProperty}! To finalise your stay, please upload a photo of your ID or passport — Italian law requires every overnight guest to be registered with local authorities (TULPS Art. 109). It takes 30 seconds.`
    : `${safeFirst}, ${safeProperty} is hosting you on ${safeCheckIn}. Italian law requires every overnight guest to be registered with local authorities, so please upload a photo of your ID or passport — 30 seconds, secure, and only ${safeProperty} sees it.`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safeProperty}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">Guest registration</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">🪪</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">Upload your ID</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">
          For ${safeProperty}'s legal registration with Italian authorities.
        </p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">
          Hi ${safeFirst},
        </p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          ${intro}
        </p>

        <div style="margin:24px 0">
          <a href="${url}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            Upload my document
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            <strong>What you'll need</strong><br>
            → A photo of the front of your ID, passport, or driving licence<br>
            → 30 seconds — your phone camera is fine<br>
            → The link expires 14 days after your booking
          </p>
        </div>

        <p style="font-size:12px;color:#999;margin:16px 0 0;line-height:1.5">
          🔒 Encrypted in transit and at rest. Visible only to ${safeProperty}.
          Retained 6 months as required by Italian law, then automatically deleted.
        </p>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${safeProperty} · Powered by Bedly</p>
    </div>
  </div>
</body>
</html>`;

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <security@bedly.io>`,
    to: data.guestEmail,
    subject,
    html,
  });
}
