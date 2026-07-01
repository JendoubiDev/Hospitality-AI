import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the booker check-in confirmation email.
// Mirrors the pattern in payment-receipt.ts. Every key MUST exist in all 4
// locales — enforced by the test suite.
const T = {
  subtitle:           { en: "Check-in Confirmation",       it: "Conferma check-in",          de: "Check-in-Bestätigung",        fr: "Confirmation d'arrivée" },
  heading:            { en: "Check-in Complete",           it: "Check-in completato",        de: "Check-in abgeschlossen",      fr: "Arrivée confirmée" },
  subheading:         { en: "Your details have been saved", it: "I tuoi dati sono stati registrati", de: "Ihre Daten wurden gespeichert", fr: "Vos données ont été enregistrées" },
  greeting:           { en: "Hi {name},",                 it: "Ciao {name},",               de: "Hallo {name},",               fr: "Bonjour {name}," },
  body:               {
    en: "Your check-in for {property} has been saved. You can return to your stay portal at any time using the link below to update your details or view your access information when it becomes available.",
    it: "Il tuo check-in per {property} è stato salvato. Puoi tornare al portale del soggiorno in qualsiasi momento dal link qui sotto per modificare i dati o vedere le informazioni di accesso quando saranno disponibili.",
    de: "Ihr Check-in für {property} wurde gespeichert. Sie können jederzeit über den folgenden Link zum Aufenthaltsportal zurückkehren, um Ihre Daten zu aktualisieren oder Ihre Zugangsinformationen einzusehen, sobald diese verfügbar sind.",
    fr: "Votre arrivée pour {property} a été enregistrée. Vous pouvez revenir au portail de séjour à tout moment via le lien ci-dessous pour modifier vos informations ou consulter vos données d'accès lorsqu'elles seront disponibles.",
  },
  missingNote:        {
    en: "There {count, plural, =1 {is still 1 guest} other {are still {count} guests}} left to register. Open the panel below to send the link.",
    it: "Mancano ancora {count} {count, plural, =1 {ospite} other {ospiti}} da registrare. Apri il pannello qui sotto per inviare il link.",
    de: "Es {count, plural, =1 {fehlt noch 1 Gast} other {fehlen noch {count} Gäste}}. Öffnen Sie das Panel unten, um den Link zu senden.",
    fr: "Il reste encore {count} {count, plural, =1 {client} other {clients}} à enregistrer. Ouvrez le panneau ci-dessous pour envoyer le lien.",
  },
  manageGuests:       { en: "Manage Guest Check-in",      it: "Gestisci ospiti del check-in", de: "Gäste-Check-in verwalten",  fr: "Gérer l'arrivée des clients" },
  openPortal:         { en: "Open Stay Portal",           it: "Apri il portale soggiorno",   de: "Aufenthaltsportal öffnen",    fr: "Ouvrir le portail de séjour" },
  keepNote:           {
    en: "Keep this email — the portal link is your key to Wi-Fi info, house rules, and shareable links for other guests.",
    it: "Conserva questa email — il link al portale è la tua chiave di accesso a info Wi-Fi, regole della casa, e link condivisibili per gli altri ospiti.",
    de: "Bewahren Sie diese E-Mail auf — der Portal-Link ist Ihr Schlüssel zu WLAN-Informationen, Hausregeln und teilbaren Links für andere Gäste.",
    fr: "Conservez cet e-mail — le lien vers le portail est votre clé d'accès aux informations Wi-Fi, aux règles de la maison et aux liens partageables pour les autres clients.",
  },
  footer:             { en: "Powered by Bedly",           it: "Powered by Bedly",            de: "Powered by Bedly",            fr: "Powered by Bedly" },
  questionsContact:   { en: "Questions? Contact",         it: "Domande? Scrivi a",           de: "Fragen? Kontaktieren Sie",    fr: "Des questions ? Contactez" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type CheckinTranslationKey = keyof typeof T;

function tr(key: CheckinTranslationKey, locale: EmailLocale): string {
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

/**
 * Confirmation email fired the first time a booker submits Step 4 Consent
 * on the stay-portal wizard. Gives the booker a stable re-entry point
 * (link to the portal home or, for multi-guest bookings, the dedicated
 * /stay/[id]/guests dashboard) — important on mobile where the in-app
 * redirect after submit isn't always reliable.
 *
 * Idempotency: the manifest PATCH route already only stamps
 * precheckin_completed_at once, and we send this email only from inside
 * that conditional block. Re-submits are no-ops here.
 */
export async function sendBookerCheckinConfirmation(opts: {
  to: string;
  bookerName: string;
  propertyName: string;
  bookingRef: string;
  checkInDate: string;
  portalUrl: string;
  manageGuestsUrl: string | null; // null for single-guest bookings
  missingGuestCount: number;
  /** Guest's preferred language (raw value from guests.language; normalized
   *  internally). Falls back to "en" when absent or unsupported. */
  language?: string | null;
}) {
  if (!resend) return;

  const lang: EmailLocale = normalizeLocale(opts.language);
  const bcp47 = LOCALE_TO_BCP47[lang];

  const safeProperty = escapeHtml(opts.propertyName);
  const firstName = opts.bookerName.split(" ")[0] || "Guest";
  const safeFirst = escapeHtml(firstName);
  const safeRef = escapeHtml(opts.bookingRef);
  const safePortalUrl = escapeHtml(opts.portalUrl);
  const safeManageUrl = opts.manageGuestsUrl
    ? escapeHtml(opts.manageGuestsUrl)
    : null;

  // Format check-in date in the guest's locale
  const formattedCheckIn = (() => {
    try {
      return new Date(opts.checkInDate).toLocaleDateString(bcp47, {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return escapeHtml(opts.checkInDate);
    }
  })();

  const subject = `${tr("subtitle", lang)} · ${opts.propertyName}`;

  // Missing-guests note — uses simple count substitution
  const missingNote =
    opts.missingGuestCount > 0
      ? (() => {
          const count = opts.missingGuestCount;
          const singular = count === 1;
          // Build locale-appropriate sentence without ICU plural parser
          const texts: Record<EmailLocale, string> = {
            en: `There ${singular ? "is still 1 guest" : `are still ${count} guests`} left to register. Open the panel below to send the link.`,
            it: `Mancano ancora ${count} ${singular ? "ospite" : "ospiti"} da registrare. Apri il pannello qui sotto per inviare il link.`,
            de: `Es ${singular ? "fehlt noch 1 Gast" : `fehlen noch ${count} Gäste`}. Öffnen Sie das Panel unten, um den Link zu senden.`,
            fr: `Il reste encore ${count} ${singular ? "client" : "clients"} à enregistrer. Ouvrez le panneau ci-dessous pour envoyer le lien.`,
          };
          return `<p style="font-size:14px;color:#92400E;margin:0 0 20px;line-height:1.6;background:#FFFBEB;border:1px solid #FCD34D;border-radius:12px;padding:14px">${texts[lang]}</p>`;
        })()
      : "";

  const manageBtn = safeManageUrl
    ? `<div style="margin:24px 0">
        <a href="${safeManageUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
          ${tr("manageGuests", lang)}
        </a>
       </div>`
    : "";

  const bodyText = tr("body", lang)
    .replace("{property}", safeProperty);

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safeProperty}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">${safeRef} · ${tr("subtitle", lang)} ${formattedCheckIn}</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#10B981;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">&#10003;</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${tr("heading", lang)}</h2>
        <p style="color:rgba(255,255,255,0.92);font-size:14px;margin:8px 0 0">${tr("subheading", lang)}</p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">${tr("greeting", lang).replace("{name}", safeFirst)}</p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          ${bodyText}
        </p>

        ${missingNote}
        ${manageBtn}

        <div style="margin:24px 0">
          <a href="${safePortalUrl}" style="display:block;background:#1a1a1a;color:#fff;text-align:center;padding:14px;border-radius:12px;text-decoration:none;font-weight:600;font-size:15px">
            ${tr("openPortal", lang)}
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            ${tr("keepNote", lang)}
          </p>
        </div>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${safeProperty} · ${tr("footer", lang)}</p>
      <p>${tr("questionsContact", lang)} <a href="mailto:hello@bedly.io" style="color:#FF385C">hello@bedly.io</a></p>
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
