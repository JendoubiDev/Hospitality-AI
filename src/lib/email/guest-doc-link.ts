import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the guest-doc-link email. Mirrors the
// pattern in payment-receipt.ts — no import of the UI i18n catalogue on
// the server. Every key MUST exist in all 4 locales.
const T = {
  // ── subject lines ───────────────────────────────────────────────────────
  subjectBooker:      { en: "Confirm your stay at {property} — ID upload",          it: "Conferma il tuo soggiorno a {property} — Carica documento",         de: "Bestätige deinen Aufenthalt in {property} — Dokument hochladen",       fr: "Confirmez votre séjour à {property} — Téléversement de document" },
  subjectCompanion:   { en: "{property} needs your ID — quick upload",              it: "{property} ha bisogno del tuo documento — caricamento rapido",       de: "{property} benötigt dein Dokument — schnelles Hochladen",              fr: "{property} a besoin de votre document — téléversement rapide" },
  // ── header / hero ───────────────────────────────────────────────────────
  guestRegistration:  { en: "Guest registration",                                    it: "Registrazione ospite",                                               de: "Gästeregistrierung",                                                   fr: "Enregistrement des clients" },
  uploadYourId:       { en: "Upload your ID",                                        it: "Carica il tuo documento",                                            de: "Dokument hochladen",                                                   fr: "Téléversez votre document" },
  heroSub:            { en: "For {property}'s legal registration with Italian authorities.", it: "Per la registrazione legale di {property} presso le autorità italiane.", de: "Für die gesetzliche Registrierung von {property} bei den italienischen Behörden.", fr: "Pour l'enregistrement légal de {property} auprès des autorités italiennes." },
  // ── greeting ────────────────────────────────────────────────────────────
  hi:                 { en: "Hi {name},",                                            it: "Ciao {name},",                                                       de: "Hallo {name},",                                                        fr: "Bonjour {name}," },
  // ── body — booker ───────────────────────────────────────────────────────
  introBooker:        { en: "Thanks for booking at {property}! To finalise your stay, please upload a photo of your ID or passport — Italian law requires every overnight guest to be registered with local authorities (TULPS Art. 109). It takes 30 seconds.", it: "Grazie per aver prenotato a {property}! Per finalizzare il soggiorno, carica una foto del tuo documento d'identità o passaporto — la legge italiana obbliga la registrazione di ogni ospite presso le autorità locali (TULPS Art. 109). Bastano 30 secondi.", de: "Danke für deine Buchung bei {property}! Um deinen Aufenthalt abzuschließen, lade bitte ein Foto deines Ausweises oder Reisepasses hoch — das italienische Recht verpflichtet zur Registrierung jedes Gastes bei den lokalen Behörden (TULPS Art. 109). Das dauert nur 30 Sekunden.", fr: "Merci pour votre réservation à {property} ! Pour finaliser votre séjour, veuillez téléverser une photo de votre pièce d'identité ou passeport — la loi italienne exige l'enregistrement de chaque client auprès des autorités locales (TULPS Art. 109). Cela prend 30 secondes." },
  // ── body — companion ────────────────────────────────────────────────────
  introCompanion:     { en: "{name}, {property} is hosting you on {checkIn}. Italian law requires every overnight guest to be registered with local authorities, so please upload a photo of your ID or passport — 30 seconds, secure, and only {property} sees it.", it: "{name}, {property} ti ospita il {checkIn}. La legge italiana obbliga la registrazione di ogni ospite presso le autorità locali: carica una foto del tuo documento d'identità o passaporto — 30 secondi, sicuro e visibile solo a {property}.", de: "{name}, {property} beherbergt dich am {checkIn}. Das italienische Recht verpflichtet zur Registrierung jedes Gastes — bitte lade ein Foto deines Ausweises oder Reisepasses hoch: 30 Sekunden, sicher und nur {property} hat Einsicht.", fr: "{name}, {property} vous accueille le {checkIn}. La loi italienne exige l'enregistrement de chaque client : téléversez une photo de votre pièce d'identité ou passeport — 30 secondes, sécurisé, et visible uniquement par {property}." },
  // ── CTA button ──────────────────────────────────────────────────────────
  ctaButton:          { en: "Upload my document",                                    it: "Carica il mio documento",                                            de: "Mein Dokument hochladen",                                              fr: "Téléverser mon document" },
  // ── what you need ───────────────────────────────────────────────────────
  whatYouNeed:        { en: "What you'll need",                                      it: "Cosa ti servirà",                                                    de: "Was du brauchst",                                                      fr: "Ce dont vous aurez besoin" },
  needItem1:          { en: "A photo of the front of your ID, passport, or driving licence", it: "Una foto del fronte del tuo documento d'identità, passaporto o patente", de: "Ein Foto der Vorderseite deines Ausweises, Reisepasses oder Führerscheins", fr: "Une photo du recto de votre pièce d'identité, passeport ou permis de conduire" },
  needItem2:          { en: "30 seconds — your phone camera is fine",                it: "30 secondi — la fotocamera del telefono va benissimo",               de: "30 Sekunden — die Handykamera reicht völlig",                          fr: "30 secondes — l'appareil photo de votre téléphone suffit" },
  needItem3:          { en: "The link expires 14 days after your booking",           it: "Il link scade 14 giorni dopo la prenotazione",                       de: "Der Link läuft 14 Tage nach deiner Buchung ab",                        fr: "Le lien expire 14 jours après votre réservation" },
  // ── privacy notice ──────────────────────────────────────────────────────
  privacy:            { en: "🔒 Encrypted in transit and at rest. Visible only to {property}. Retained 6 months as required by Italian law, then automatically deleted.", it: "🔒 Crittografato in transito e a riposo. Visibile solo a {property}. Conservato 6 mesi come richiesto dalla legge italiana, poi eliminato automaticamente.", de: "🔒 Verschlüsselt bei der Übertragung und im Ruhezustand. Nur für {property} sichtbar. 6 Monate gespeichert gemäß italienischem Recht, danach automatisch gelöscht.", fr: "🔒 Chiffré en transit et au repos. Visible uniquement par {property}. Conservé 6 mois conformément à la loi italienne, puis supprimé automatiquement." },
  // ── footer ──────────────────────────────────────────────────────────────
  poweredBy:          { en: "{property} · Powered by Bedly",                         it: "{property} · Powered by Bedly",                                      de: "{property} · Powered by Bedly",                                        fr: "{property} · Powered by Bedly" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type DocLinkTranslationKey = keyof typeof T;

function tr(key: DocLinkTranslationKey, locale: EmailLocale): string {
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

export async function sendGuestDocLink(data: {
  guestName: string;
  guestEmail: string;
  token: string;
  propertyName: string;
  checkIn: string;
  isBooker: boolean;
  language?: string | null;
}) {
  if (!resend) return;

  const lang: EmailLocale = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const url = `${baseUrl}/guest-doc/${encodeURIComponent(data.token)}`;

  const safeProperty = escapeHtml(data.propertyName);
  const safeFirst = escapeHtml(data.guestName.split(" ")[0] || "Guest");
  const safeCheckIn = escapeHtml(
    new Date(data.checkIn).toLocaleDateString(bcp47, {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );

  const subject = data.isBooker
    ? tr("subjectBooker", lang).replace("{property}", data.propertyName)
    : tr("subjectCompanion", lang).replace("{property}", data.propertyName);

  const intro = data.isBooker
    ? tr("introBooker", lang).replace(/\{property\}/g, safeProperty)
    : tr("introCompanion", lang)
        .replace("{name}", safeFirst)
        .replace(/\{property\}/g, safeProperty)
        .replace("{checkIn}", safeCheckIn);

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safeProperty}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">${tr("guestRegistration", lang)}</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">🪪</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${tr("uploadYourId", lang)}</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">
          ${tr("heroSub", lang).replace("{property}", safeProperty)}
        </p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">
          ${tr("hi", lang).replace("{name}", safeFirst)}
        </p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          ${intro}
        </p>

        <div style="margin:24px 0">
          <a href="${url}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            ${tr("ctaButton", lang)}
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            <strong>${tr("whatYouNeed", lang)}</strong><br>
            → ${tr("needItem1", lang)}<br>
            → ${tr("needItem2", lang)}<br>
            → ${tr("needItem3", lang)}
          </p>
        </div>

        <p style="font-size:12px;color:#999;margin:16px 0 0;line-height:1.5">
          ${tr("privacy", lang).replace(/\{property\}/g, safeProperty)}
        </p>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${tr("poweredBy", lang).replace("{property}", safeProperty)}</p>
    </div>
  </div>
</body>
</html>`;

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <security@bedly.io>`,
    to: data.guestEmail,
    subject,
    html,
  });
}
