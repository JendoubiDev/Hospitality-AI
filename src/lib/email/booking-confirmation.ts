import { resend } from "./resend";
import { generateGuideToken } from "@/lib/guide-token";
import { safeFromName } from "./sanitize-from";

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface BookingEmailData {
  guestName: string;
  guestEmail: string;
  bookingRef: string;
  bookingId: string;
  roomName: string;
  roomEmoji: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  total: number;
  extras: Array<{ name: string; price: number }>;
  propertyName: string;
  propertyAddress: string;
  agreementPdf?: Buffer;
  /** When set, a "Verify your email" call-to-action is prepended to the email body. */
  emailVerificationToken?: string;
}

export async function sendBookingConfirmation(data: BookingEmailData) {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";

  // C-03: Generate a signed, time-limited token for the guest guide link.
  // The same token also authenticates the stay portal (/stay/[bookingId])
  // which is now the primary guest-facing page for the whole stay.
  let guideUrl = `${baseUrl}/guide/${data.bookingId}`;
  let stayPortalUrl = `${baseUrl}/stay/${data.bookingId}`;
  try {
    const token = generateGuideToken(data.bookingId);
    guideUrl = `${baseUrl}/guide/${data.bookingId}?token=${token}`;
    stayPortalUrl = `${baseUrl}/stay/${data.bookingId}?token=${token}`;
  } catch {
    // GUIDE_TOKEN_SECRET not set — links will require token on arrival
  }

  const extrasHtml = data.extras.length > 0
    ? data.extras.map((e) => `<tr><td style="padding:8px 0;color:#666">${escapeHtml(e.name)}</td><td style="padding:8px 0;text-align:right;font-weight:600">€${escapeHtml(e.price)}</td></tr>`).join("")
    : "";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">

    <!-- Header -->
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${escapeHtml(data.propertyName)}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">Booking Confirmation</p>
    </div>

    <!-- Main Card -->
    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">

      <!-- Success Banner -->
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">${data.emailVerificationToken ? "⏳" : "✓"}</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${data.emailVerificationToken ? "One more step" : "Booking Confirmed!"}</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">
          ${data.emailVerificationToken ? "Verify your email to confirm the booking." : `Thank you, ${escapeHtml(data.guestName.split(" ")[0])}!`}
        </p>
      </div>

      ${data.emailVerificationToken ? `
      <!-- Email verification CTA -->
      <div style="padding:24px;text-align:center;background:#fff8ef;border-bottom:1px solid #eee">
        <p style="font-size:14px;color:#1a1a1a;margin:0 0 12px">
          Click below to confirm <strong>${escapeHtml(data.guestEmail)}</strong> is yours.
          The link expires in 6 hours.
        </p>
        <a href="${baseUrl}/verify-email?token=${encodeURIComponent(data.emailVerificationToken)}"
           style="display:inline-block;background:#FF385C;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700">
          Verify my email
        </a>
      </div>
      ` : ""}

      <!-- Booking Details -->
      <div style="padding:24px">

        <!-- Booking Ref -->
        <div style="text-align:center;margin-bottom:24px">
          <span style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#888">Booking Reference</span>
          <div style="font-size:24px;font-weight:800;color:#1a1a1a;font-family:monospace;margin-top:4px">#${escapeHtml(data.bookingRef)}</div>
        </div>

        <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px" />

        <!-- Room -->
        <div style="margin-bottom:20px">
          <span style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#888">Room</span>
          <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
            <span style="font-size:28px">${escapeHtml(data.roomEmoji)}</span>
            <div>
              <div style="font-weight:700;color:#1a1a1a">${escapeHtml(data.roomName)}</div>
              <div style="font-size:13px;color:#888">${escapeHtml(data.nights)} night${data.nights > 1 ? "s" : ""}</div>
            </div>
          </div>
        </div>

        <!-- Dates -->
        <div style="display:flex;gap:12px;margin-bottom:20px">
          <div style="flex:1;background:#f8f8f8;border-radius:12px;padding:12px">
            <div style="font-size:11px;text-transform:uppercase;color:#888;font-weight:600">Check-in</div>
            <div style="font-weight:700;color:#1a1a1a;margin-top:4px">${escapeHtml(formatDateEmail(data.checkIn))}</div>
            <div style="font-size:12px;color:#888">After 3:00 PM</div>
          </div>
          <div style="flex:1;background:#f8f8f8;border-radius:12px;padding:12px">
            <div style="font-size:11px;text-transform:uppercase;color:#888;font-weight:600">Check-out</div>
            <div style="font-weight:700;color:#1a1a1a;margin-top:4px">${escapeHtml(formatDateEmail(data.checkOut))}</div>
            <div style="font-size:12px;color:#888">Before 11:00 AM</div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid #eee;margin:0 0 16px" />

        <!-- Price Breakdown -->
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:8px 0;color:#666">Room (${escapeHtml(data.nights)} × night)</td>
            <td style="padding:8px 0;text-align:right;font-weight:600">€${escapeHtml(data.total - data.extras.reduce((s, e) => s + e.price, 0))}</td>
          </tr>
          ${extrasHtml}
          <tr>
            <td colspan="2"><hr style="border:none;border-top:1px solid #eee;margin:8px 0" /></td>
          </tr>
          <tr>
            <td style="padding:8px 0;font-weight:700;font-size:16px;color:#1a1a1a">Total</td>
            <td style="padding:8px 0;text-align:right;font-weight:800;font-size:20px;color:#FF385C">€${escapeHtml(data.total)}</td>
          </tr>
        </table>
      </div>

      <!-- Stay Portal CTA -->
      <div style="background:#fff8f9;padding:20px 24px;border-top:1px solid #eee;text-align:center">
        <p style="font-size:14px;color:#1a1a1a;font-weight:700;margin:0 0 6px">All the info you need for your stay</p>
        <p style="font-size:13px;color:#666;margin:0 0 14px">Wi-Fi, house rules, access code, local tips — all in one place.</p>
        <a href="${stayPortalUrl}"
           style="display:inline-block;background:#FF385C;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">
          View your stay portal →
        </a>
      </div>

      <!-- What's Next -->
      <div style="background:#f8f8f8;padding:20px 24px;border-top:1px solid #eee">
        <div style="font-weight:700;font-size:14px;color:#1a1a1a;margin-bottom:12px">What happens next?</div>
        <div style="font-size:13px;color:#666;line-height:2">
          → Complete your <a href="${stayPortalUrl}" style="color:#FF385C">check-in form</a> before arrival<br>
          → Access code will appear in your <a href="${stayPortalUrl}" style="color:#FF385C">stay portal</a> 24h before check-in<br>
          → <a href="${guideUrl}" style="color:#FF385C">Digital guide</a> with local tips available anytime
        </div>
      </div>

      <!-- Chat Button -->
      <div style="padding:20px 24px;border-top:1px solid #eee;text-align:center">
        <div style="font-size:13px;color:#666;margin-bottom:12px">Have a question before your stay?</div>
        <a href="${baseUrl}/chat/${escapeHtml(data.bookingId)}" style="display:inline-block;background:#FF385C;color:#fff;text-align:center;padding:14px 32px;border-radius:12px;text-decoration:none;font-weight:700;font-size:14px">
          💬 Chat with your host
        </a>
      </div>

      <!-- Cancel link -->
      <div style="padding:16px 24px;border-top:1px solid #eee;text-align:center">
        <a href="${baseUrl}/booking/cancel?ref=${data.bookingRef}" style="font-size:12px;color:#999;text-decoration:underline">
          Need to cancel? Click here
        </a>
      </div>
    </div>

    <!-- Footer -->
    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${escapeHtml(data.propertyName)} · ${escapeHtml(data.propertyAddress)}</p>
      <p>Questions? Reply to this email or <a href="${baseUrl}/chat/${escapeHtml(data.bookingId)}" style="color:#FF385C">chat with us</a>.</p>
    </div>
  </div>
</body>
</html>`;

  if (!resend) {
    return;
  }

  const attachments = data.agreementPdf
    ? [{ filename: `rental-agreement-${data.bookingRef}.pdf`, content: data.agreementPdf }]
    : [];

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <booking@bedly.io>`,
    to: data.guestEmail,
    subject: `Booking Confirmed — #${data.bookingRef} | ${data.propertyName}`,
    html,
    attachments,
  });
}

function formatDateEmail(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
