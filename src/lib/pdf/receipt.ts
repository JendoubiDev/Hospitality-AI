import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatMoney, normalizeCurrency, type BookingCurrency } from "@/lib/currency";
import type { EmailLocale } from "@/lib/email/booking-confirmation";

// ---------------------------------------------------------------------------
// Localization
// Self-contained translation table — mirrors payment-receipt.ts wording exactly
// so the PDF and the email body are consistent.
// ---------------------------------------------------------------------------

const T = {
  // Section / title labels
  receiptTitle:    { en: "PAYMENT RECEIPT",    it: "RICEVUTA DI PAGAMENTO", de: "ZAHLUNGSBELEG",         fr: "REÇU DE PAIEMENT" },
  stayDetails:     { en: "STAY DETAILS",        it: "DETTAGLI SOGGIORNO",    de: "AUFENTHALTSDETAILS",    fr: "DÉTAILS DU SÉJOUR" },
  priceBreakdown:  { en: "PRICE BREAKDOWN",     it: "RIEPILOGO PREZZI",      de: "PREISÜBERSICHT",        fr: "DÉTAIL DES PRIX" },

  // Metadata row labels
  receiptDate:     { en: "Receipt Date",        it: "Data ricevuta",         de: "Belegdatum",            fr: "Date du reçu" },
  bookingReference:{ en: "Booking Reference",   it: "Riferimento prenotazione", de: "Buchungsreferenz",   fr: "Référence de réservation" },
  guest:           { en: "Guest",               it: "Ospite",                de: "Gast",                  fr: "Client" },
  paymentId:       { en: "Payment ID",          it: "ID pagamento",          de: "Zahlungs-ID",           fr: "ID de paiement" },
  paymentMethod:   { en: "Payment Method",      it: "Metodo di pagamento",   de: "Zahlungsart",           fr: "Mode de paiement" },

  // Stay row labels
  checkIn:         { en: "Check-in",            it: "Check-in",              de: "Check-in",              fr: "Arrivée" },
  checkOut:        { en: "Check-out",           it: "Check-out",             de: "Check-out",             fr: "Départ" },
  duration:        { en: "Duration",            it: "Durata",                de: "Dauer",                 fr: "Durée" },

  // Price breakdown
  subtotalExVat:   { en: "Subtotal (excl. VAT)", it: "Subtotale (IVA escl.)", de: "Zwischensumme (exkl. MwSt.)", fr: "Sous-total (hors TVA)" },
  vat:             { en: "VAT ({rate}%)", it: "IVA ({rate}%)", de: "MwSt. ({rate}%)", fr: "TVA ({rate}%)" },

  // Total
  totalPaid:       { en: "TOTAL PAID",          it: "TOTALE PAGATO",         de: "GESAMT BEZAHLT",        fr: "TOTAL PAYÉ" },

  // Night label (singular / plural)
  night:           { en: "night",               it: "notte",                 de: "Nacht",                 fr: "nuit" },
  nights:          { en: "nights",              it: "notti",                 de: "Nächte",                fr: "nuits" },

  // Stay (used in footer address block)
  stay:            { en: "Stay",                it: "Soggiorno",             de: "Aufenthalt",            fr: "Séjour" },

  // Payment method labels
  pmCard:          { en: "Card",                it: "Carta",                 de: "Karte",                 fr: "Carte" },
  pmBankTransfer:  { en: "Bank transfer",       it: "Bonifico bancario",     de: "Banküberweisung",       fr: "Virement bancaire" },
  pmCash:          { en: "Cash",                it: "Contanti",              de: "Bargeld",               fr: "Espèces" },

  // Footer
  footerIssued:    { en: "Receipt issued by",   it: "Ricevuta emessa da",    de: "Beleg ausgestellt von", fr: "Reçu émis par" },
  footerPowered:   { en: "Powered by Bedly",    it: "Powered by Bedly",      de: "Powered by Bedly",      fr: "Powered by Bedly" },
  footerContact:   {
    en: "For questions about this booking, please contact your host directly.",
    it: "Per domande su questa prenotazione, contatta direttamente il tuo host.",
    de: "Bei Fragen zu dieser Buchung wenden Sie sich bitte direkt an Ihren Gastgeber.",
    fr: "Pour toute question concernant cette réservation, contactez directement votre hôte.",
  },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type PdfTranslationKey = keyof typeof T;

function tr(key: PdfTranslationKey, locale: EmailLocale): string {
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

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ReceiptData {
  guestName: string;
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
  currency?: BookingCurrency;
  /** Guest's preferred language (raw value from guests.language; normalized
   *  internally). Falls back to "en" when absent or unsupported. */
  language?: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(dateStr: string, bcp47: string): string {
  return new Date(dateStr).toLocaleDateString(bcp47, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatPaymentMethod(method: string, lang: EmailLocale): string {
  const labels: Record<string, PdfTranslationKey> = {
    bank_transfer: "pmBankTransfer",
    card: "pmCard",
    cash: "pmCash",
  };
  const key = labels[method];
  return key ? tr(key, lang) : method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ---------------------------------------------------------------------------
// PDF generator
// ---------------------------------------------------------------------------

export async function generateReceiptPdf(data: ReceiptData): Promise<Buffer> {
  const lang = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];
  const nightsLabel = data.nights === 1 ? tr("night", lang) : tr("nights", lang);

  const cur = normalizeCurrency(data.currency ?? "EUR");
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const black = rgb(0, 0, 0);
  const grey = rgb(0.4, 0.4, 0.4);
  const lightGrey = rgb(0.6, 0.6, 0.6);
  const primary = rgb(1, 0.22, 0.36); // #FF385C

  let y = 780;
  const leftMargin = 50;
  const rightMargin = 545;

  // Right-align an amount to the right margin so € figures of varying width
  // (€1.00 vs €1,234.50) line up cleanly. Without this each amount started
  // at a fixed x and visually drifted.
  const drawAmountRight = (
    text: string,
    yPos: number,
    f: typeof font,
    size: number,
    color: ReturnType<typeof rgb>,
  ) => {
    const width = f.widthOfTextAtSize(text, size);
    page.drawText(text, { x: rightMargin - width, y: yPos, font: f, size, color });
  };

  // Header
  page.drawText(data.propertyName, { x: leftMargin, y, font: fontBold, size: 20, color: black });
  y -= 20;
  page.drawText(data.propertyAddress, { x: leftMargin, y, font, size: 10, color: grey });
  y -= 40;

  // Title
  page.drawText(tr("receiptTitle", lang), { x: leftMargin, y, font: fontBold, size: 14, color: primary });
  y -= 30;

  // Divider
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  // Receipt details
  const details: Array<[string, string]> = [
    [tr("receiptDate", lang),     new Date().toLocaleDateString(bcp47, { day: "numeric", month: "long", year: "numeric" })],
    [tr("bookingReference", lang), `#${data.bookingRef}`],
    [tr("guest", lang),           data.guestName],
    [tr("paymentId", lang),       data.stripeId],
    [tr("paymentMethod", lang),   formatPaymentMethod(data.paymentMethod, lang)],
  ];

  for (const [label, value] of details) {
    page.drawText(label, { x: leftMargin, y, font, size: 10, color: lightGrey });
    page.drawText(value, { x: 250, y, font, size: 10, color: black });
    y -= 18;
  }

  y -= 15;
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  // Stay details
  page.drawText(tr("stayDetails", lang), { x: leftMargin, y, font: fontBold, size: 11, color: black });
  y -= 22;

  page.drawText(tr("checkIn", lang), { x: leftMargin, y, font, size: 10, color: lightGrey });
  page.drawText(formatDate(data.checkIn, bcp47), { x: 250, y, font, size: 10, color: black });
  y -= 18;

  page.drawText(tr("checkOut", lang), { x: leftMargin, y, font, size: 10, color: lightGrey });
  page.drawText(formatDate(data.checkOut, bcp47), { x: 250, y, font, size: 10, color: black });
  y -= 18;

  page.drawText(tr("duration", lang), { x: leftMargin, y, font, size: 10, color: lightGrey });
  page.drawText(`${data.nights} ${nightsLabel}`, { x: 250, y, font, size: 10, color: black });
  y -= 28;

  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  // Price breakdown
  page.drawText(tr("priceBreakdown", lang), { x: leftMargin, y, font: fontBold, size: 11, color: black });
  y -= 22;

  const roomPrice = data.total - data.extras.reduce((s, e) => s + e.price, 0);
  page.drawText(`${data.roomName} (${data.nights} ${nightsLabel})`, { x: leftMargin, y, font, size: 10, color: black });
  drawAmountRight(formatMoney(roomPrice, cur, { decimals: 2 }), y, font, 10, black);
  y -= 18;

  for (const extra of data.extras) {
    page.drawText(extra.name, { x: leftMargin, y, font, size: 10, color: grey });
    drawAmountRight(formatMoney(extra.price, cur, { decimals: 2 }), y, font, 10, black);
    y -= 18;
  }

  if (data.vatRate > 0) {
    const vatAmount = data.total - data.total / (1 + data.vatRate / 100);
    const subtotal = data.total - vatAmount;
    y -= 5;
    page.drawText(tr("subtotalExVat", lang), { x: leftMargin, y, font, size: 10, color: grey });
    drawAmountRight(formatMoney(subtotal, cur, { decimals: 2 }), y, font, 10, black);
    y -= 18;
    page.drawText(tr("vat", lang).replace("{rate}", String(data.vatRate)), { x: leftMargin, y, font, size: 10, color: grey });
    drawAmountRight(formatMoney(vatAmount, cur, { decimals: 2 }), y, font, 10, black);
    y -= 18;
  }

  y -= 5;
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 1, color: rgb(0.85, 0.85, 0.85) });

  // Total — black for the amount (matches every other line on the receipt
  // and reads as a number, not a status indicator). The earlier green
  // implied "approved/active" semantics that don't apply to a paid figure.
  page.drawText(tr("totalPaid", lang), { x: leftMargin, y, font: fontBold, size: 13, color: black });
  drawAmountRight(formatMoney(data.paid, cur, { decimals: 2 }), y, fontBold, 16, black);
  y -= 40;

  // Footer — Bedly is the platform; the host is the merchant of record
  // under Stripe Connect Direct Charges. Keep the platform attribution
  // brief and route guest support to the host's existing channels.
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });
  page.drawText(`${tr("footerIssued", lang)} ${data.propertyName} · ${tr("footerPowered", lang)}`, { x: leftMargin, y, font, size: 8, color: lightGrey });
  y -= 14;
  page.drawText(tr("footerContact", lang), { x: leftMargin, y, font, size: 8, color: lightGrey });

  const pdfBytes = await doc.save();
  return Buffer.from(pdfBytes);
}
