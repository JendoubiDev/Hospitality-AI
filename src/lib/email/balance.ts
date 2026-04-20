import { resend } from "./resend";
import { safeFromName } from "./sanitize-from";

interface BaseEmailData {
  guestName: string;
  guestEmail: string;
  bookingRef: string;
  propertyName: string;
  amount: number;
  checkIn: string;
}

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function shell(title: string, content: string): string {
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;margin:0 auto;padding:40px 20px;color:#1a1a1a">
      <h1 style="font-size:22px;margin:0 0 16px">${title}</h1>
      ${content}
      <p style="font-size:12px;color:#999;margin-top:32px;border-top:1px solid #eee;padding-top:16px">
        Questions? Reply to this email or contact support@bedly.io
      </p>
    </div>
  `;
}

/**
 * T-3 days reminder: balance will be auto-charged in 3 days.
 */
export async function sendBalanceReminder(data: BaseEmailData & { dueDate: string }) {
  if (!resend) return;
  const from = safeFromName(`${data.propertyName} via Bedly`);
  const checkInPretty = new Date(data.checkIn).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const duePretty = new Date(data.dueDate).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject: `Balance reminder · €${data.amount} for your stay at ${data.propertyName}`,
    html: shell(
      "Your balance will be charged soon",
      `
        <p style="line-height:1.6;color:#444">Hi ${escapeHtml(data.guestName)},</p>
        <p style="line-height:1.6;color:#444">
          Your stay at <strong>${escapeHtml(data.propertyName)}</strong> is approaching (check-in ${checkInPretty}).
          We'll automatically charge the remaining <strong>€${data.amount}</strong> on <strong>${duePretty}</strong> using the card on file.
        </p>
        <p style="line-height:1.6;color:#444">
          If your card details have changed, please update your payment method now to avoid issues at check-in.
        </p>
        <a href="${BASE_URL}/booking/payment-method?ref=${data.bookingRef}"
           style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:8px">
          Update payment method
        </a>
        <p style="font-size:12px;color:#999;margin-top:24px">Booking ref: <strong>${data.bookingRef}</strong></p>
      `
    ),
  });
}

/**
 * Balance charged successfully — receipt confirmation.
 */
export async function sendBalanceCharged(data: BaseEmailData) {
  if (!resend) return;
  const from = safeFromName(`${data.propertyName} via Bedly`);
  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject: `Receipt · €${data.amount} charged for ${data.propertyName}`,
    html: shell(
      "Balance paid — booking fully settled",
      `
        <p style="line-height:1.6;color:#444">Hi ${escapeHtml(data.guestName)},</p>
        <p style="line-height:1.6;color:#444">
          We've charged the remaining <strong>€${data.amount}</strong> for your stay at <strong>${escapeHtml(data.propertyName)}</strong>.
          Your booking is now fully paid — see you soon.
        </p>
        <p style="font-size:12px;color:#999;margin-top:24px">Booking ref: <strong>${data.bookingRef}</strong></p>
      `
    ),
  });
}

/**
 * Balance charge failed — guest needs to update card or pay manually.
 */
export async function sendBalanceFailed(data: BaseEmailData & { reason?: string }) {
  if (!resend) return;
  const from = safeFromName(`${data.propertyName} via Bedly`);
  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject: `Action needed · We couldn't charge €${data.amount} for ${data.propertyName}`,
    html: shell(
      "We couldn't process your balance",
      `
        <p style="line-height:1.6;color:#444">Hi ${escapeHtml(data.guestName)},</p>
        <p style="line-height:1.6;color:#444">
          We tried to charge the remaining <strong>€${data.amount}</strong> for your stay at
          <strong>${escapeHtml(data.propertyName)}</strong> but the payment didn't go through.
        </p>
        <p style="line-height:1.6;color:#444">
          To keep your booking, please update your payment method within 48 hours.
        </p>
        <a href="${BASE_URL}/booking/payment-method?ref=${data.bookingRef}"
           style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:8px">
          Update payment method
        </a>
        <p style="font-size:12px;color:#999;margin-top:24px">Booking ref: <strong>${data.bookingRef}</strong></p>
      `
    ),
  });
}
