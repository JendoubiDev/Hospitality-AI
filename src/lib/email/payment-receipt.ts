import { resend } from "./resend";
import { generateReceiptPdf } from "@/lib/pdf/receipt";
import { safeFromName } from "./sanitize-from";
import { formatMoney, type BookingCurrency } from "@/lib/currency";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the payment-receipt email. Mirrors the
// pattern in booking-confirmation.ts (no import of the UI i18n catalogue on
// the server). Every key MUST exist in all 4 locales — enforced by the test.
const T = {
  receiptSubtitle:   { en: "Payment Receipt",        it: "Ricevuta di pagamento",  de: "Zahlungsbeleg",             fr: "Reçu de paiement" },
  paymentReceived:   { en: "Payment Received",       it: "Pagamento ricevuto",     de: "Zahlung erhalten",          fr: "Paiement reçu" },
  paidSuccessfully:  { en: "{amount} paid successfully", it: "{amount} pagati con successo", de: "{amount} erfolgreich bezahlt", fr: "{amount} payés avec succès" },
  bookingReference:  { en: "Booking Reference",      it: "Riferimento prenotazione", de: "Buchungsreferenz",        fr: "Référence de réservation" },
  paymentId:         { en: "Payment ID",             it: "ID pagamento",           de: "Zahlungs-ID",               fr: "ID de paiement" },
  paymentMethod:     { en: "Payment Method",         it: "Metodo di pagamento",    de: "Zahlungsart",               fr: "Mode de paiement" },
  date:              { en: "Date",                    it: "Data",                   de: "Datum",                     fr: "Date" },
  subtotalExVat:     { en: "Subtotal (excl. VAT)",   it: "Subtotale (IVA escl.)",  de: "Zwischensumme (exkl. MwSt.)", fr: "Sous-total (hors TVA)" },
  vat:               { en: "VAT ({rate}%)",          it: "IVA ({rate}%)",          de: "MwSt. ({rate}%)",           fr: "TVA ({rate}%)" },
  totalPaid:         { en: "Total Paid",             it: "Totale pagato",          de: "Gesamt bezahlt",            fr: "Total payé" },
  night:             { en: "night",                  it: "notte",                  de: "Nacht",                     fr: "nuit" },
  nights:            { en: "nights",                 it: "notti",                  de: "Nächte",                    fr: "nuits" },
  stay:              { en: "Stay",                    it: "Soggiorno",              de: "Aufenthalt",                fr: "Séjour" },
  footerReceipt:     { en: "This is your payment receipt. A PDF copy is attached.", it: "Questa è la tua ricevuta di pagamento. Una copia PDF è allegata.", de: "Dies ist Ihr Zahlungsbeleg. Eine PDF-Kopie ist beigefügt.", fr: "Ceci est votre reçu de paiement. Une copie PDF est jointe." },
  questionsContact:  { en: "Questions? Contact",     it: "Domande? Scrivi a",      de: "Fragen? Kontaktieren Sie",  fr: "Des questions ? Contactez" },
  pmCard:            { en: "Card",                   it: "Carta",                  de: "Karte",                     fr: "Carte" },
  pmBankTransfer:    { en: "Bank transfer",          it: "Bonifico bancario",      de: "Banküberweisung",           fr: "Virement bancaire" },
  pmCash:            { en: "Cash",                    it: "Contanti",               de: "Bargeld",                   fr: "Espèces" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type ReceiptTranslationKey = keyof typeof T;

function tr(key: ReceiptTranslationKey, locale: EmailLocale): string {
  return T[key][locale] ?? T[key].en;
}

function normalizeLocale(raw: string | null | undefined): EmailLocale {
  return raw === "it" || raw === "de" || raw === "fr" ? raw : "en";
}

const LOCALE_TO_BCP47: Record<EmailLocale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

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
  /** Guest's preferred language (raw value from guests.language; normalized
   *  internally). Falls back to "en" when absent or unsupported. */
  language?: string | null;
}

export async function sendPaymentReceipt(data: PaymentReceiptData) {
  if (!resend) return;

  const lang: EmailLocale = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];
  const currency: BookingCurrency = data.currency ?? "EUR";
  const roomTotal = data.total - data.extras.reduce((s, e) => s + e.price, 0);
  const vatAmount = data.vatRate > 0 ? (data.total - data.total / (1 + data.vatRate / 100)) : 0;
  const subtotal = data.total - vatAmount;
  const paymentMethodLabel = formatPaymentMethod(data.paymentMethod, lang);
  const nightsLabel = data.nights === 1 ? tr("night", lang) : tr("nights", lang);

  const extrasHtml = data.extras.length > 0
    ? data.extras.map((e) => `<tr><td style="padding:6px 0;color:#666;font-size:13px">${e.name}</td><td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(e.price, currency, { decimals: 2 })}</td></tr>`).join("")
    : "";

  const vatHtml = data.vatRate > 0 ? `
    <tr><td style="padding:6px 0;color:#666;font-size:13px">${tr("subtotalExVat", lang)}</td><td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(subtotal, currency, { decimals: 2 })}</td></tr>
    <tr><td style="padding:6px 0;color:#666;font-size:13px">${tr("vat", lang).replace("{rate}", String(data.vatRate))}</td><td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(vatAmount, currency, { decimals: 2 })}</td></tr>
  ` : "";

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">

    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${data.propertyName}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">${tr("receiptSubtitle", lang)}</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">

      <div style="background:#22c55e;padding:20px;text-align:center">
        <h2 style="color:#fff;font-size:18px;font-weight:700;margin:0">${tr("paymentReceived", lang)}</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">${tr("paidSuccessfully", lang).replace("{amount}", formatMoney(data.paid, currency, { decimals: 2 }))}</p>
      </div>

      <div style="padding:24px">

        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px">
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">${tr("bookingReference", lang)}</td>
            <td style="padding:6px 0;text-align:right;font-weight:700;font-family:monospace">#${data.bookingRef}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">${tr("paymentId", lang)}</td>
            <td style="padding:6px 0;text-align:right;font-family:monospace;font-size:11px;color:#666">${data.stripeId}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">${tr("paymentMethod", lang)}</td>
            <td style="padding:6px 0;text-align:right">${paymentMethodLabel}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#888;font-size:12px">${tr("date", lang)}</td>
            <td style="padding:6px 0;text-align:right">${new Date().toLocaleDateString(bcp47, { day: "numeric", month: "long", year: "numeric" })}</td>
          </tr>
        </table>

        <hr style="border:none;border-top:1px solid #eee;margin:0 0 16px" />

        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:6px 0;color:#666;font-size:13px">${data.roomName} (${data.nights} ${nightsLabel})</td>
            <td style="padding:6px 0;text-align:right;font-size:13px">${formatMoney(roomTotal, currency, { decimals: 2 })}</td>
          </tr>
          ${extrasHtml}
          ${vatHtml}
          <tr>
            <td colspan="2"><hr style="border:none;border-top:1px solid #eee;margin:8px 0" /></td>
          </tr>
          <tr>
            <td style="padding:8px 0;font-weight:700;font-size:16px;color:#1a1a1a">${tr("totalPaid", lang)}</td>
            <td style="padding:8px 0;text-align:right;font-weight:800;font-size:20px;color:#22c55e">${formatMoney(data.paid, currency, { decimals: 2 })}</td>
          </tr>
        </table>
      </div>

      <div style="background:#f8f8f8;padding:16px 24px;border-top:1px solid #eee">
        <div style="font-size:12px;color:#666">
          <strong>${data.propertyName}</strong><br>
          ${data.propertyAddress}<br>
          ${tr("stay", lang)}: ${formatDateEmail(data.checkIn, bcp47)} — ${formatDateEmail(data.checkOut, bcp47)}
        </div>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${tr("footerReceipt", lang)}</p>
      <p>${tr("questionsContact", lang)} <a href="mailto:hello@bedly.io" style="color:#FF385C">hello@bedly.io</a></p>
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
    subject: `${tr("receiptSubtitle", lang)} — #${data.bookingRef} | ${data.propertyName}`,
    html,
    attachments,
  });
}

function formatPaymentMethod(method: string, lang: EmailLocale): string {
  const labels: Record<string, ReceiptTranslationKey> = {
    bank_transfer: "pmBankTransfer",
    card: "pmCard",
    cash: "pmCash",
  };
  const key = labels[method];
  return key ? tr(key, lang) : method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDateEmail(dateStr: string, bcp47: string): string {
  return new Date(dateStr).toLocaleDateString(bcp47, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
