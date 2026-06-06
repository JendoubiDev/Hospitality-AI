import { resend } from "./resend";
import { safeFromName } from "./sanitize-from";
import { formatIban, type BankTransferConfig } from "@/lib/bank-transfer";
import { formatMoney, normalizeCurrency, type BookingCurrency } from "@/lib/currency";

interface Input {
  guestName: string;
  guestEmail: string;
  bookingRef: string;
  propertyName: string;
  amount: number;
  checkIn: string;
  dueAt: string;
  bank: BankTransferConfig;
  /** Property currency. Defaults to EUR so existing callers need no changes. */
  currency?: BookingCurrency;
}

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function sendBankTransferInstructions(data: Input) {
  if (!resend) return;
  const cur: BookingCurrency = normalizeCurrency(data.currency);
  const amountFmt = formatMoney(data.amount, cur, { decimals: 2 });
  const from = safeFromName(`${data.propertyName} via Bedly`);
  const duePretty = new Date(data.dueAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const checkInPretty = new Date(data.checkIn).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const reference = `${data.bookingRef} ${data.guestName}`;

  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject: `Bank transfer instructions · ${amountFmt} for ${data.propertyName}`,
    html: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;margin:0 auto;padding:32px 20px;color:#1a1a1a">
        <h1 style="font-size:22px;margin:0 0 8px">Complete your bank transfer</h1>
        <p style="color:#666;line-height:1.6;margin:0 0 24px">
          Hi ${esc(data.guestName)}, your stay at <strong>${esc(data.propertyName)}</strong> on ${checkInPretty} is reserved.
          To confirm, please transfer <strong>${amountFmt}</strong> by <strong>${duePretty}</strong>.
        </p>

        <div style="background:#f7f5f2;border:1px solid #e5e1db;border-radius:12px;padding:20px;margin-bottom:16px">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">IBAN</div>
          <div style="font-family:'SF Mono',Consolas,monospace;font-size:15px;font-weight:600;color:#1a1a1a;margin-bottom:14px">${formatIban(data.bank.iban)}</div>

          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">Account holder</div>
          <div style="font-size:15px;color:#1a1a1a;margin-bottom:14px">${esc(data.bank.account_holder)}</div>

          ${data.bank.bank_name ? `
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">Bank</div>
          <div style="font-size:15px;color:#1a1a1a;margin-bottom:14px">${esc(data.bank.bank_name)}</div>
          ` : ""}

          ${data.bank.bic ? `
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">BIC / SWIFT</div>
          <div style="font-family:'SF Mono',Consolas,monospace;font-size:15px;color:#1a1a1a;margin-bottom:14px">${esc(data.bank.bic)}</div>
          ` : ""}

          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">Amount</div>
          <div style="font-size:22px;font-weight:700;color:#1a1a1a;margin-bottom:14px">${amountFmt}</div>

          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">Reference (paste in the description)</div>
          <div style="font-family:'SF Mono',Consolas,monospace;font-size:15px;font-weight:600;color:#1a1a1a">${esc(reference)}</div>
        </div>

        ${data.bank.instructions ? `
        <p style="color:#666;line-height:1.6;font-size:14px;margin:0 0 16px">${esc(data.bank.instructions)}</p>
        ` : ""}

        <a href="${BASE_URL}/booking/bank-transfer/${data.bookingRef}?email=${encodeURIComponent(data.guestEmail)}"
           style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:8px">
          View booking & upload receipt
        </a>

        <p style="color:#999;font-size:12px;margin-top:28px;border-top:1px solid #eee;padding-top:16px">
          Your booking is held until the transfer arrives. If we don&apos;t receive it by ${duePretty} the booking will be automatically cancelled.
        </p>
      </div>
    `,
  });
}
