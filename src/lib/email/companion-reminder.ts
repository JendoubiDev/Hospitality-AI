import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";
import type { EmailLocale } from "./booking-confirmation";

/**
 * T-3 / T-1 / T-0 nudge to an incomplete companion guest.
 *
 * Sent by /api/cron/companion-reminders once per tier per row (gated by
 * reminder_t3_sent_at / reminder_t1_sent_at / reminder_d0_sent_at). The
 * three tiers share copy with only a sharper subject line at T-0.
 *
 * Localized to EN / IT / DE / FR via the guest's preferred language field.
 * Falls back to "en" when absent or unsupported.
 */

// Every key MUST exist in all 4 locales — enforced by the `satisfies` cast.
const T = {
  subtitle:        { en: "Guest Registration",            it: "Registrazione ospite",                    de: "Gastregistrierung",                              fr: "Enregistrement client" },
  heading:         { en: "Document Reminder",             it: "Promemoria documenti",                    de: "Dokument-Erinnerung",                            fr: "Rappel document" },
  checkInLabel:    { en: "Check-in {date}",               it: "Check-in {date}",                         de: "Check-in {date}",                                fr: "Arrivée {date}" },
  greeting:        { en: "Hello {name},",                 it: "Ciao {name},",                            de: "Hallo {name},",                                  fr: "Bonjour {name}," },
  bodyIntro:       { en: "For your stay at {property} please complete your document registration.", it: "Per il tuo soggiorno a {property} ti chiediamo di completare la registrazione documenti.", de: "Für Ihren Aufenthalt bei {property} bitten wir Sie, die Dokumentenregistrierung abzuschließen.", fr: "Pour votre séjour à {property}, veuillez compléter l'enregistrement de vos documents." },
  urgencyD0:       { en: "Check-in is <strong>today</strong> — complete your registration now to avoid delays on arrival.", it: "Il check-in è <strong>oggi</strong> — completa subito la registrazione per evitare ritardi all'arrivo.", de: "Der Check-in ist <strong>heute</strong> — schließen Sie die Registrierung jetzt ab, um Verzögerungen bei der Ankunft zu vermeiden.", fr: "L'arrivée est <strong>aujourd'hui</strong> — complétez votre enregistrement maintenant pour éviter tout retard à l'arrivée." },
  urgencyD1:       { en: "Check-in is <strong>tomorrow</strong>. It takes just 30 seconds to complete your registration.", it: "Il check-in è <strong>domani</strong>. Bastano 30 secondi per completare la registrazione.", de: "Der Check-in ist <strong>morgen</strong>. Die Registrierung dauert nur 30 Sekunden.", fr: "L'arrivée est <strong>demain</strong>. Il suffit de 30 secondes pour compléter votre enregistrement." },
  urgencyDN:       { en: "Your arrival is in <strong>{days} days</strong>. Complete your document registration so you are ready.", it: "Mancano <strong>{days} giorni</strong> al tuo arrivo. Completa la registrazione documenti per non farti trovare impreparato.", de: "Ihre Ankunft ist in <strong>{days} Tagen</strong>. Schließen Sie die Dokumentenregistrierung ab, damit Sie vorbereitet sind.", fr: "Votre arrivée est dans <strong>{days} jours</strong>. Complétez l'enregistrement de vos documents pour être prêt." },
  cta:             { en: "Complete registration",         it: "Completa la registrazione",               de: "Registrierung abschließen",                      fr: "Compléter l'enregistrement" },
  security:        { en: "🔒 The link expires 14 days after issue. Only {property} will see your data.", it: "🔒 Il link scade 14 giorni dopo l'emissione. Solo {property} vedrà i tuoi dati.", de: "🔒 Der Link läuft 14 Tage nach der Ausstellung ab. Nur {property} wird Ihre Daten sehen.", fr: "🔒 Le lien expire 14 jours après son émission. Seul {property} verra vos données." },
  footer:          { en: "{property} · Powered by Bedly", it: "{property} · Powered by Bedly",           de: "{property} · Powered by Bedly",                  fr: "{property} · Powered by Bedly" },
  subjectToday:    { en: "Today is check-in at {property} — complete your registration", it: "Oggi è il check-in a {property} — completa la registrazione", de: "Heute ist Check-in bei {property} — Registrierung abschließen", fr: "Aujourd'hui c'est votre arrivée à {property} — complétez votre enregistrement" },
  subjectReminder: { en: "Reminder: complete your registration for {property}", it: "Promemoria: completa la registrazione per {property}", de: "Erinnerung: Registrierung für {property} abschließen", fr: "Rappel : complétez votre enregistrement pour {property}" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type CompanionReminderKey = keyof typeof T;

function tr(key: CompanionReminderKey, locale: EmailLocale): string {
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

export async function sendCompanionReminder(opts: {
  to: string;
  uploadUrl: string;
  propertyName: string;
  checkInDate: string;
  guestName: string;
  daysToCheckIn: number;
  /** Guest's preferred language (raw value from booking_guests.language; normalized internally). */
  language?: string | null;
}) {
  if (!resend) return;

  const lang = normalizeLocale(opts.language);
  const bcp47 = LOCALE_TO_BCP47[lang];

  const safeProperty = escapeHtml(opts.propertyName);
  const safeFirst = escapeHtml(opts.guestName.split(" ")[0] || (lang === "de" ? "Gast" : lang === "fr" ? "client" : lang === "it" ? "ospite" : "guest"));
  const safeUrl = escapeHtml(opts.uploadUrl);

  const formattedDate = new Date(`${opts.checkInDate}T00:00:00Z`).toLocaleDateString(bcp47, {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const subject =
    opts.daysToCheckIn === 0
      ? tr("subjectToday", lang).replace("{property}", opts.propertyName)
      : tr("subjectReminder", lang).replace("{property}", opts.propertyName);

  const urgency =
    opts.daysToCheckIn === 0
      ? tr("urgencyD0", lang)
      : opts.daysToCheckIn === 1
        ? tr("urgencyD1", lang)
        : tr("urgencyDN", lang).replace("{days}", String(opts.daysToCheckIn));

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safeProperty}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">${tr("subtitle", lang)}</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">⏰</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${tr("heading", lang)}</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">${tr("checkInLabel", lang).replace("{date}", formattedDate)}</p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">${tr("greeting", lang).replace("{name}", safeFirst)}</p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          ${tr("bodyIntro", lang).replace("{property}", safeProperty)} ${urgency}
        </p>

        <div style="margin:24px 0">
          <a href="${safeUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            ${tr("cta", lang)}
          </a>
        </div>

        <p style="font-size:12px;color:#999;margin:16px 0 0;line-height:1.5">
          ${tr("security", lang).replace("{property}", safeProperty)}
        </p>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${tr("footer", lang).replace("{property}", safeProperty)}</p>
    </div>
  </div>
</body>
</html>`;

  await resend.emails.send({
    from: `${safeFromName(opts.propertyName)} <security@bedly.io>`,
    to: opts.to,
    subject,
    html,
  });
}
