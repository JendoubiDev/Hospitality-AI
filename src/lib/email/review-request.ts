import { resend } from "./resend";
import { safeFromName } from "./sanitize-from";
import { generateGuideToken } from "@/lib/guide-token";
import { escapeHtml } from "@/lib/utils/html-escape";

interface ReviewRequestData {
  guestName: string;
  guestEmail: string;
  bookingId: string;
  propertyName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
}

export async function sendReviewRequest(data: ReviewRequestData) {
  if (!resend) return;

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

  let reviewUrl = `${baseUrl}/review/${data.bookingId}`;
  try {
    const token = generateGuideToken(data.bookingId);
    reviewUrl = `${baseUrl}/review/${data.bookingId}?token=${token}`;
  } catch {
    // GUIDE_TOKEN_SECRET not set — review link will 401
  }

  const firstName = data.guestName.split(" ")[0];
  const safePropertyName = escapeHtml(data.propertyName);
  const safeFirstName = escapeHtml(firstName);
  const safeRoomName = escapeHtml(data.roomName);

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:520px;margin:0 auto;padding:40px 20px">

    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:22px;font-weight:800;color:#1a1a1a;margin:0">${safePropertyName}</h1>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="padding:32px 24px;text-align:center">
        <div style="font-size:40px;margin-bottom:16px">&#11088;&#11088;&#11088;&#11088;&#11088;</div>
        <h2 style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0">How was your stay?</h2>
        <p style="font-size:14px;color:#666;margin:12px 0 0;line-height:1.6">
          Hi ${safeFirstName}, thank you for staying at ${safePropertyName}!
          We hope you had a wonderful time.
        </p>
        <p style="font-size:14px;color:#666;margin:8px 0 24px;line-height:1.6">
          We'd love to hear about your experience. It only takes 30 seconds.
        </p>

        <a href="${reviewUrl}" style="display:inline-block;background:#FF385C;color:#fff;text-align:center;padding:14px 40px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
          Rate your stay
        </a>
      </div>

      <div style="background:#f8f8f8;padding:16px 24px;border-top:1px solid #eee;text-align:center">
        <p style="font-size:12px;color:#888;margin:0">
          ${safeRoomName} &middot; ${escapeHtml(formatDate(data.checkIn))} - ${escapeHtml(formatDate(data.checkOut))}
        </p>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px">
      <p style="font-size:12px;color:#999">
        Your feedback helps us improve and helps other travelers find us.
      </p>
    </div>
  </div>
</body>
</html>`;

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <reviews@bedly.io>`,
    to: data.guestEmail,
    subject: `How was your stay at ${data.propertyName}?`,
    html,
  });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}
