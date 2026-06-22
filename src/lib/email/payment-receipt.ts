import { resend } from "./resend";
import { generateReceiptPdf } from "@/lib/pdf/receipt";
import { safeFromName } from "./sanitize-from";
import { formatMoney, type BookingCurrency } from "@/lib/currency";

interface PaymentReceiptData {
  guestName: string;
  guestEmail: string;
  bookingRef: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  total: number;
  paid: number;
  extras: Array<{ name: string; price: number }>;
  paymentMethod: string;
  stripeId: string;
  propertyName: string;
  propertyAddress: string;
  vatRate: number;
  /** Property currency. Defaults to EUR so existing callers need no changes. */
  currency?: BookingCurrency;
}

export async function sendPaymentReceipt(data: PaymentReceiptData) {
  if (!resend) return;

  // const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const currency: BookingCurrency = data.currency ?? "EUR";
  const roomTotal = data.total - data.extras.reduce((s, e) => s + e.price, 0);
  const vatAmount = data.vatRate > 0 ? (data.total - data.total / (1 + data.vatRate / 100)) : 0;
  const subtotal = data.total - vatAmount;
  const paymentMethodLabel = formatPaymentMethod(data.paymentMethod);

  const extrasHtml = data.extras.length > 0
    ? data.extras.map((e) => `<tr><td style="padding:6px 0;color:#666;font-size:13px">${e.name}</td><td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(e.price, currency, { decimals: 2 })}</td></tr>`).join("")
    : "";

  const vatHtml = data.vatRate > 0 ? `
    <tr><td style="padding:6px 0;color:#666;font-size:13px">Subtotal (excl. VAT)</td><td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(subtotal, currency, { decimals: 2 })}</td></tr>
    <tr><td style="padding:6px 0;color:#666;font-size:13px">VAT (${data.vatRate}%)</td><td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(vatAmount, currency, { decimals: 2 })}</td></tr>
  ` : "";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">

    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${data.propertyName}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">Payment Receipt</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">

      <div style="background:#22c55e;padding:20px;text-align:center">
        <h2 style="color:#fff;font-size:18px;font-weight:700;margin:0">Payment Received</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">${formatMoney(data.paid, currency, { decimals: 2 })} paid successfully</p>
      </div>

      <div style="padding:24px">

        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px">
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">Booking Reference</td>
            <td style="padding:6px 0;text-align:right;font-weight:700;font-family:monospace">#${data.bookingRef}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">Payment ID</td>
            <td style="padding:6px 0;text-align:right;font-family:monospace;font-size:11px;color:#666">${data.stripeId}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">Payment Method</td>
            <td style="padding:6px 0;text-align:right">${paymentMethodLabel}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">Date</td>
            <td style="padding:6px 0;text-align:right">${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</td>
          </tr>
        </table>

        <hr style="border:none;border-top:1px solid #eee;margin:0 0 16px" />

        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:6px 0;color:#666;font-size:13px">${data.roomName} (${data.nights} night${data.nights > 1 ? "s" : ""})</td>
            <td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(roomTotal, currency, { decimals: 2 })}</td>
          </tr>
          ${extrasHtml}
          ${vatHtml}
          <tr>
            <td colspan="2"><hr style="border:none;border-top:1px solid #eee;margin:8px 0" /></td>
          </tr>
          <tr>
            <td style="padding:8px 0;font-weight:700;font-size:16px;color:#1a1a1a">Total Paid</td>
            <td style="padding:8px 0;text-align:right;font-weight:800;font-size:20px;color:#22c55e">${formatMoney(data.paid, currency, { decimals: 2 })}</td>
          </tr>
        </table>
      </div>

      <div style="background:#f8f8f8;padding:16px 24px;border-top:1px solid #eee">
        <div style="font-size:12px;color:#666">
          <strong>${data.propertyName}</strong><br>
          ${data.propertyAddress}<br>
          Stay: ${formatDateEmail(data.checkIn)} — ${formatDateEmail(data.checkOut)}
        </div>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>This is your payment receipt. A PDF copy is attached.</p>
      <p>Questions? Contact <a href="mailto:hello@bedly.io" style="color:#FF385C">hello@bedly.io</a></p>
    </div>
  </div>
</body>
</html>`;

  // Generate PDF receipt
  let pdfBuffer: Buffer | undefined;
  try {
    pdfBuffer = await generateReceiptPdf(data);
  } catch (err) {
    console.error("[PaymentReceipt] PDF generation failed:", err);
  }

  const attachments = pdfBuffer
    ? [{ filename: `receipt-${data.bookingRef}.pdf`, content: pdfBuffer }]
    : [];

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <billing@bedly.io>`,
    to: data.guestEmail,
    subject: `Payment Receipt — #${data.bookingRef} | ${data.propertyName}`,
    html,
    attachments,
  });
}

function formatPaymentMethod(method: string): string {
  const labels: Record<string, string> = {
    bank_transfer: "Bank transfer",
    card: "Card",
    cash: "Cash",
  };
  return labels[method] || method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDateEmail(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
