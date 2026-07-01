import { resend } from "./resend";
import { safeFromName } from "./sanitize-from";
import { formatIban, type BankTransferConfig } from "@/lib/bank-transfer";
import { formatMoney, normalizeCurrency, type BookingCurrency } from "@/lib/currency";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the bank-transfer email. Mirrors the
// pattern in payment-receipt.ts (no import of the UI i18n catalogue on the
// server). Every key MUST exist in all 4 locales.
const T = {
  subject:          { en: "Bank transfer instructions · {amount} for {property}", it: "Istruzioni bonifico · {amount} per {property}", de: "Überweisungshinweise · {amount} für {property}", fr: "Instructions de virement · {amount} pour {property}" },
  heading:          { en: "Complete your bank transfer", it: "Completa il tuo bonifico", de: "Schließe deine Banküberweisung ab", fr: "Finalisez votre virement bancaire" },
  intro:            { en: "Hi {name}, your stay at {property} on {checkIn} is reserved. To confirm, please transfer {amount} by {due}.", it: "Ciao {name}, il tuo soggiorno a {property} il {checkIn} è riservato. Per confermarlo, trasferisci {amount} entro il {due}.", de: "Hallo {name}, dein Aufenthalt bei {property} am {checkIn} ist reserviert. Um ihn zu bestätigen, überweise bitte {amount} bis {due}.", fr: "Bonjour {name}, votre séjour à {property} le {checkIn} est réservé. Pour le confirmer, veuillez virer {amount} avant le {due}." },
  labelIban:        { en: "IBAN", it: "IBAN", de: "IBAN", fr: "IBAN" },
  labelHolder:      { en: "Account holder", it: "Intestatario del conto", de: "Kontoinhaber", fr: "Titulaire du compte" },
  labelBank:        { en: "Bank", it: "Banca", de: "Bank", fr: "Banque" },
  labelBic:         { en: "BIC / SWIFT", it: "BIC / SWIFT", de: "BIC / SWIFT", fr: "BIC / SWIFT" },
  labelAmount:      { en: "Amount", it: "Importo", de: "Betrag", fr: "Montant" },
  labelReference:   { en: "Reference (paste in the description)", it: "Causale (incolla nella descrizione)", de: "Verwendungszweck (in die Beschreibung einfügen)", fr: "Référence (à coller dans la description)" },
  cta:              { en: "View booking & upload receipt", it: "Vedi prenotazione e carica la ricevuta", de: "Buchung ansehen & Beleg hochladen", fr: "Voir la réservation et envoyer le reçu" },
  footerHold:       { en: "Your booking is held until the transfer arrives. If we don’t receive it by {due} the booking will be automatically cancelled.", it: "La tua prenotazione è riservata fino al ricevimento del bonifico. Se non lo riceviamo entro il {due} la prenotazione verrà automaticamente annullata.", de: "Ihre Buchung ist reserviert, bis die Überweisung eingeht. Erhalten wir sie nicht bis zum {due}, wird die Buchung automatisch storniert.", fr: "Votre réservation est maintenue jusqu’à réception du virement. Si nous ne le recevons pas avant le {due}, la réservation sera automatiquement annulée." },
  questionsContact: { en: "Questions? Contact", it: "Domande? Scrivi a", de: "Fragen? Kontaktieren Sie", fr: "Des questions ? Contactez" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type BankTransferTranslationKey = keyof typeof T;

function tr(key: BankTransferTranslationKey, locale: EmailLocale): string {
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
  /** Guest's preferred language (raw value from guests.language; normalized
   *  internally). Falls back to "en" when absent or unsupported. */
  language?: string | null;
}

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function sendBankTransferInstructions(data: Input) {
  if (!resend) return;

  const lang: EmailLocale = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];
  const cur: BookingCurrency = normalizeCurrency(data.currency);
  const amountFmt = formatMoney(data.amount, cur, { decimals: 2 });
  const from = safeFromName(`${data.propertyName} via Bedly`);

  const duePretty = new Date(data.dueAt).toLocaleDateString(bcp47, { weekday: "long", day: "numeric", month: "long" });
  const checkInPretty = new Date(data.checkIn).toLocaleDateString(bcp47, { weekday: "long", day: "numeric", month: "long" });

  const reference = `${data.bookingRef} ${data.guestName}`;

  const subject = tr("subject", lang)
    .replace("{amount}", amountFmt)
    .replace("{property}", data.propertyName);

  const intro = tr("intro", lang)
    .replace("{name}", esc(data.guestName))
    .replace("{property}", `<strong>${esc(data.propertyName)}</strong>`)
    .replace("{checkIn}", checkInPretty)
    .replace("{amount}", `<strong>${amountFmt}</strong>`)
    .replace("{due}", `<strong>${duePretty}</strong>`);

  const footerHold = tr("footerHold", lang).replace(/{due}/g, duePretty);

  const bankNameHtml = data.bank.bank_name
    ? `
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">${tr("labelBank", lang)}</div>
      <div style="font-size:15px;color:#1a1a1a;margin-bottom:14px">${esc(data.bank.bank_name)}</div>`
    : "";

  const bicHtml = data.bank.bic
    ? `
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">${tr("labelBic", lang)}</div>
      <div style="font-family:'SF Mono',Consolas,monospace;font-size:15px;color:#1a1a1a;margin-bottom:14px">${esc(data.bank.bic)}</div>`
    : "";

  const instructionsHtml = data.bank.instructions
    ? `<p style="color:#666;line-height:1.6;font-size:14px;margin:0 0 16px">${esc(data.bank.instructions)}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px;color:#1a1a1a">
    <h1 style="font-size:22px;margin:0 0 8px">${tr("heading", lang)}</h1>
    <p style="color:#666;line-height:1.6;margin:0 0 24px">${intro}</p>

    <div style="background:#f7f5f2;border:1px solid #e5e1db;border-radius:12px;padding:20px;margin-bottom:16px">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">${tr("labelIban", lang)}</div>
      <div style="font-family:'SF Mono',Consolas,monospace;font-size:15px;font-weight:600;color:#1a1a1a;margin-bottom:14px">${formatIban(data.bank.iban)}</div>

      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">${tr("labelHolder", lang)}</div>
      <div style="font-size:15px;color:#1a1a1a;margin-bottom:14px">${esc(data.bank.account_holder)}</div>

      ${bankNameHtml}
      ${bicHtml}

      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">${tr("labelAmount", lang)}</div>
      <div style="font-size:22px;font-weight:700;color:#1a1a1a;margin-bottom:14px">${amountFmt}</div>

      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888;margin-bottom:4px">${tr("labelReference", lang)}</div>
      <div style="font-family:'SF Mono',Consolas,monospace;font-size:15px;font-weight:600;color:#1a1a1a">${esc(reference)}</div>
    </div>

    ${instructionsHtml}

    <a href="${BASE_URL}/booking/bank-transfer/${data.bookingRef}?email=${encodeURIComponent(data.guestEmail)}"
       style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:8px">
      ${tr("cta", lang)}
    </a>

    <p style="color:#999;font-size:12px;margin-top:28px;border-top:1px solid #eee;padding-top:16px">
      ${footerHold}
    </p>
    <p style="color:#999;font-size:12px;margin-top:8px">
      ${tr("questionsContact", lang)} <a href="mailto:hello@bedly.io" style="color:#FF385C">hello@bedly.io</a>
    </p>
  </div>
</body>
</html>`;

  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject,
    html,
  });
}
