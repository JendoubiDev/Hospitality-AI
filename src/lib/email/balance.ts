import { resend } from "./resend";
import { safeFromName } from "./sanitize-from";
import { formatMoney, type BookingCurrency } from "@/lib/currency";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the balance email family. Mirrors the
// pattern in payment-receipt.ts. Every key MUST exist in all 4 locales.
const T = {
  // --- Subjects ---
  reminderSubject:      { en: "Balance reminder · {amount} for your stay at {property}", it: "Promemoria saldo · {amount} per il tuo soggiorno presso {property}", de: "Erinnerung Restbetrag · {amount} für Ihren Aufenthalt bei {property}", fr: "Rappel solde · {amount} pour votre séjour chez {property}" },
  chargedSubject:       { en: "Receipt · {amount} charged for {property}", it: "Ricevuta · {amount} addebitato per {property}", de: "Beleg · {amount} für {property} abgebucht", fr: "Reçu · {amount} débité pour {property}" },
  failedSubject:        { en: "Action needed · We couldn't charge {amount} for {property}", it: "Azione richiesta · Non siamo riusciti ad addebitare {amount} per {property}", de: "Handlungsbedarf · {amount} für {property} konnte nicht abgebucht werden", fr: "Action requise · Nous n'avons pas pu débiter {amount} pour {property}" },

  // --- Reminder ---
  reminderTitle:        { en: "Your balance will be charged soon", it: "Il tuo saldo verrà addebitato a breve", de: "Ihr Restbetrag wird bald abgebucht", fr: "Votre solde sera bientôt débité" },
  reminderApproaching:  { en: "Your stay at <strong>{property}</strong> is approaching (check-in {checkIn}). We'll automatically charge the remaining <strong>{amount}</strong> on <strong>{dueDate}</strong> using the card on file.", it: "Il tuo soggiorno presso <strong>{property}</strong> si sta avvicinando (check-in {checkIn}). Addebiteremo automaticamente il saldo di <strong>{amount}</strong> il <strong>{dueDate}</strong> con la carta registrata.", de: "Ihr Aufenthalt bei <strong>{property}</strong> rückt näher (Check-in {checkIn}). Wir buchen den verbleibenden Betrag von <strong>{amount}</strong> am <strong>{dueDate}</strong> automatisch von Ihrer hinterlegten Karte ab.", fr: "Votre séjour chez <strong>{property}</strong> approche (arrivée le {checkIn}). Nous débiterons automatiquement le solde de <strong>{amount}</strong> le <strong>{dueDate}</strong> sur la carte enregistrée." },
  reminderUpdateCard:   { en: "If your card details have changed, please update your payment method now to avoid issues at check-in.", it: "Se i dati della tua carta sono cambiati, aggiorna il metodo di pagamento ora per evitare problemi al check-in.", de: "Falls sich Ihre Kartendaten geändert haben, aktualisieren Sie bitte jetzt Ihre Zahlungsart, um Probleme beim Check-in zu vermeiden.", fr: "Si vos coordonnées bancaires ont changé, veuillez mettre à jour votre moyen de paiement maintenant pour éviter tout problème à l'arrivée." },
  reminderCta:          { en: "Update payment method", it: "Aggiorna metodo di pagamento", de: "Zahlungsart aktualisieren", fr: "Mettre à jour le moyen de paiement" },

  // --- Charged ---
  chargedTitle:         { en: "Balance paid — booking fully settled", it: "Saldo pagato — prenotazione completamente saldata", de: "Restbetrag bezahlt — Buchung vollständig beglichen", fr: "Solde payé — réservation entièrement réglée" },
  chargedBody:          { en: "We've charged the remaining <strong>{amount}</strong> for your stay at <strong>{property}</strong>. Your booking is now fully paid — see you soon.", it: "Abbiamo addebitato il saldo di <strong>{amount}</strong> per il tuo soggiorno presso <strong>{property}</strong>. La tua prenotazione è ora completamente saldata — a presto!", de: "Wir haben den verbleibenden Betrag von <strong>{amount}</strong> für Ihren Aufenthalt bei <strong>{property}</strong> abgebucht. Ihre Buchung ist nun vollständig bezahlt — bis bald!", fr: "Nous avons débité le solde de <strong>{amount}</strong> pour votre séjour chez <strong>{property}</strong>. Votre réservation est désormais entièrement réglée — à bientôt !" },

  // --- Failed ---
  failedTitle:          { en: "We couldn't process your balance", it: "Non siamo riusciti a elaborare il tuo saldo", de: "Ihr Restbetrag konnte nicht verarbeitet werden", fr: "Nous n'avons pas pu traiter votre solde" },
  failedBody:           { en: "We tried to charge the remaining <strong>{amount}</strong> for your stay at <strong>{property}</strong> but the payment didn't go through.", it: "Abbiamo tentato di addebitare il saldo di <strong>{amount}</strong> per il tuo soggiorno presso <strong>{property}</strong>, ma il pagamento non è andato a buon fine.", de: "Wir haben versucht, den verbleibenden Betrag von <strong>{amount}</strong> für Ihren Aufenthalt bei <strong>{property}</strong> abzubuchen, jedoch ist die Zahlung fehlgeschlagen.", fr: "Nous avons tenté de débiter le solde de <strong>{amount}</strong> pour votre séjour chez <strong>{property}</strong>, mais le paiement n'a pas abouti." },
  failedUpdate48h:      { en: "To keep your booking, please update your payment method within 48 hours.", it: "Per mantenere la tua prenotazione, aggiorna il metodo di pagamento entro 48 ore.", de: "Um Ihre Buchung zu behalten, aktualisieren Sie bitte Ihre Zahlungsart innerhalb von 48 Stunden.", fr: "Pour conserver votre réservation, veuillez mettre à jour votre moyen de paiement dans les 48 heures." },
  failedCta:            { en: "Update payment method", it: "Aggiorna metodo di pagamento", de: "Zahlungsart aktualisieren", fr: "Mettre à jour le moyen de paiement" },

  // --- Shared ---
  hi:                   { en: "Hi {name},", it: "Ciao {name},", de: "Hallo {name},", fr: "Bonjour {name}," },
  bookingRef:           { en: "Booking ref", it: "Riferimento prenotazione", de: "Buchungsreferenz", fr: "Réf. de réservation" },
  questionsContact:     { en: "Questions? Reply to this email or contact", it: "Domande? Rispondi a questa email o scrivi a", de: "Fragen? Antworten Sie auf diese E-Mail oder kontaktieren Sie", fr: "Des questions ? Répondez à cet e-mail ou contactez" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type BalanceTranslationKey = keyof typeof T;

function tr(key: BalanceTranslationKey, locale: EmailLocale): string {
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

interface BaseEmailData {
  guestName: string;
  guestEmail: string;
  bookingRef: string;
  propertyName: string;
  amount: number;
  checkIn: string;
  /** Property currency. Defaults to EUR so existing callers need no changes. */
  currency?: BookingCurrency;
  /** Guest's preferred language (raw value from guests.language; normalized
   *  internally). Falls back to "en" when absent or unsupported. */
  language?: string | null;
}

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function formatDateEmail(dateStr: string, bcp47: string): string {
  return new Date(dateStr).toLocaleDateString(bcp47, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function shell(lang: EmailLocale, title: string, content: string): string {
  return `<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px;color:#1a1a1a">
    <h1 style="font-size:22px;margin:0 0 16px">${title}</h1>
    ${content}
    <p style="font-size:12px;color:#999;margin-top:32px;border-top:1px solid #eee;padding-top:16px">
      ${tr("questionsContact", lang)} <a href="mailto:support@bedly.io" style="color:#FF385C">support@bedly.io</a>
    </p>
  </div>
</body>
</html>`;
}

/**
 * T-3 days reminder: balance will be auto-charged in 3 days.
 */
export async function sendBalanceReminder(data: BaseEmailData & { dueDate: string }) {
  if (!resend) return;
  const lang = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];
  const from = safeFromName(`${data.propertyName} via Bedly`);
  const cur: BookingCurrency = data.currency ?? "EUR";
  const amountFmt = formatMoney(data.amount, cur, { decimals: 2 });
  const checkInPretty = formatDateEmail(data.checkIn, bcp47);
  const duePretty = formatDateEmail(data.dueDate, bcp47);

  const subject = tr("reminderSubject", lang)
    .replace("{amount}", amountFmt)
    .replace("{property}", data.propertyName);

  const bodyApproaching = tr("reminderApproaching", lang)
    .replace("{property}", escapeHtml(data.propertyName))
    .replace("{checkIn}", checkInPretty)
    .replace("{amount}", amountFmt)
    .replace("{dueDate}", duePretty);

  const html = shell(
    lang,
    tr("reminderTitle", lang),
    `
      <p style="line-height:1.6;color:#444">${tr("hi", lang).replace("{name}", escapeHtml(data.guestName))}</p>
      <p style="line-height:1.6;color:#444">${bodyApproaching}</p>
      <p style="line-height:1.6;color:#444">${tr("reminderUpdateCard", lang)}</p>
      <a href="${BASE_URL}/booking/payment-method?ref=${data.bookingRef}"
         style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:8px">
        ${tr("reminderCta", lang)}
      </a>
      <p style="font-size:12px;color:#999;margin-top:24px">${tr("bookingRef", lang)}: <strong>${data.bookingRef}</strong></p>
    `
  );

  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject,
    html,
  });
}

/**
 * Balance charged successfully — receipt confirmation.
 */
export async function sendBalanceCharged(data: BaseEmailData) {
  if (!resend) return;
  const lang = normalizeLocale(data.language);
  const from = safeFromName(`${data.propertyName} via Bedly`);
  const cur: BookingCurrency = data.currency ?? "EUR";
  const amountFmt = formatMoney(data.amount, cur, { decimals: 2 });

  const subject = tr("chargedSubject", lang)
    .replace("{amount}", amountFmt)
    .replace("{property}", data.propertyName);

  const bodyCharged = tr("chargedBody", lang)
    .replace("{amount}", amountFmt)
    .replace("{property}", escapeHtml(data.propertyName));

  const html = shell(
    lang,
    tr("chargedTitle", lang),
    `
      <p style="line-height:1.6;color:#444">${tr("hi", lang).replace("{name}", escapeHtml(data.guestName))}</p>
      <p style="line-height:1.6;color:#444">${bodyCharged}</p>
      <p style="font-size:12px;color:#999;margin-top:24px">${tr("bookingRef", lang)}: <strong>${data.bookingRef}</strong></p>
    `
  );

  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject,
    html,
  });
}

/**
 * Balance charge failed — guest needs to update card or pay manually.
 */
export async function sendBalanceFailed(data: BaseEmailData & { reason?: string }) {
  if (!resend) return;
  const lang = normalizeLocale(data.language);
  const from = safeFromName(`${data.propertyName} via Bedly`);
  const cur: BookingCurrency = data.currency ?? "EUR";
  const amountFmt = formatMoney(data.amount, cur, { decimals: 2 });

  const subject = tr("failedSubject", lang)
    .replace("{amount}", amountFmt)
    .replace("{property}", data.propertyName);

  const bodyFailed = tr("failedBody", lang)
    .replace("{amount}", amountFmt)
    .replace("{property}", escapeHtml(data.propertyName));

  const html = shell(
    lang,
    tr("failedTitle", lang),
    `
      <p style="line-height:1.6;color:#444">${tr("hi", lang).replace("{name}", escapeHtml(data.guestName))}</p>
      <p style="line-height:1.6;color:#444">${bodyFailed}</p>
      <p style="line-height:1.6;color:#444">${tr("failedUpdate48h", lang)}</p>
      <a href="${BASE_URL}/booking/payment-method?ref=${data.bookingRef}"
         style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:8px">
        ${tr("failedCta", lang)}
      </a>
      <p style="font-size:12px;color:#999;margin-top:24px">${tr("bookingRef", lang)}: <strong>${data.bookingRef}</strong></p>
    `
  );

  await resend.emails.send({
    from: `${from} <bookings@bedly.io>`,
    to: data.guestEmail,
    subject,
    html,
  });
}
