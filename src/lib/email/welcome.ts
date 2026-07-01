import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the welcome email. Mirrors the pattern in
// payment-receipt.ts (no import of the UI i18n catalogue on the server). Every
// key MUST exist in all 4 locales.
const T = {
  subject:          { en: "Welcome to Bedly",                    it: "Benvenuto su Bedly",                  de: "Willkommen bei Bedly",                    fr: "Bienvenue sur Bedly" },
  tagline:          { en: "Booking, simplified.",                 it: "Prenotazioni, semplificate.",          de: "Buchungen, vereinfacht.",                 fr: "Réservations, simplifiées." },
  greeting:         { en: "Welcome, {name} 👋",                  it: "Benvenuto, {name} 👋",                 de: "Willkommen, {name} 👋",                   fr: "Bienvenue, {name} 👋" },
  intro:            {
    en: "Your Bedly account is ready. The next step is setting up your first property — it takes about 15 minutes and you'll be live with a beautiful booking page at the end.",
    it: "Il tuo account Bedly è pronto. Il prossimo passo è configurare la tua prima struttura — ci vogliono circa 15 minuti e alla fine avrai una bella pagina di prenotazione online.",
    de: "Dein Bedly-Konto ist bereit. Der nächste Schritt ist die Einrichtung deiner ersten Unterkunft — das dauert etwa 15 Minuten und danach bist du mit einer schönen Buchungsseite live.",
    fr: "Votre compte Bedly est prêt. La prochaine étape est de configurer votre premier établissement — cela prend environ 15 minutes et vous serez en ligne avec une belle page de réservation.",
  },
  cta:              { en: "Set up your property",                 it: "Configura la tua struttura",           de: "Unterkunft einrichten",                   fr: "Configurer votre établissement" },
  nextStepsTitle:   { en: "What you'll do next:",                 it: "Cosa farai adesso:",                   de: "Was du als Nächstes tust:",               fr: "Ce que vous ferez ensuite :" },
  step1:            { en: "Add your property details",            it: "Aggiungi i dettagli della struttura",  de: "Unterkunftsdaten eingeben",               fr: "Ajouter les détails de votre établissement" },
  step2:            { en: "Create rooms with photos and pricing", it: "Crea le camere con foto e prezzi",     de: "Zimmer mit Fotos und Preisen anlegen",    fr: "Créer des chambres avec photos et tarifs" },
  step3:            { en: "Configure extras (breakfast, parking, etc.)", it: "Configura i servizi aggiuntivi (colazione, parcheggio, ecc.)", de: "Extras einrichten (Frühstück, Parkplatz usw.)", fr: "Configurer les suppléments (petit-déjeuner, parking, etc.)" },
  step4:            { en: "Share your booking link with guests",  it: "Condividi il link di prenotazione con gli ospiti", de: "Deinen Buchungslink mit Gästen teilen", fr: "Partager votre lien de réservation avec vos hôtes" },
  helpNote:         { en: "Need a hand? Just reply to this email — we read every message.", it: "Hai bisogno di aiuto? Rispondi a questa email — leggiamo ogni messaggio.", de: "Brauchst du Hilfe? Antworte einfach auf diese E-Mail — wir lesen jede Nachricht.", fr: "Besoin d'aide ? Répondez simplement à cet e-mail — nous lisons chaque message." },
  footer:           { en: "Bedly — hello@bedly.io",               it: "Bedly — hello@bedly.io",               de: "Bedly — hello@bedly.io",                  fr: "Bedly — hello@bedly.io" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type WelcomeTranslationKey = keyof typeof T;

function tr(key: WelcomeTranslationKey, locale: EmailLocale): string {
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

interface WelcomeData {
  email: string;
  fullName?: string;
  /** Host's chosen language (raw value from user_metadata.locale set by
   *  /api/auth/send-otp). Normalized internally; falls back to "en". */
  language?: string | null;
}

export async function sendWelcomeEmail(data: WelcomeData) {
  if (!resend) return;

  const lang: EmailLocale = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const setupUrl = `${baseUrl}/setup`;
  const firstName = data.fullName?.split(" ")[0] || "there";
  const safeFirstName = escapeHtml(firstName);

  void bcp47; // available for date formatting if needed in future

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#f5f0e8;font-family:'DM Sans',system-ui,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">

    <div style="background:#222;padding:32px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:24px;font-weight:800;">Bedly</h1>
      <p style="margin:8px 0 0;color:#999;font-size:14px;">${tr("tagline", lang)}</p>
    </div>

    <div style="padding:32px;">
      <p style="margin:0 0 16px;font-size:18px;color:#222;font-weight:600;">${tr("greeting", lang).replace("{name}", safeFirstName)}</p>

      <p style="margin:0 0 20px;font-size:15px;color:#555;line-height:1.6;">
        ${tr("intro", lang)}
      </p>

      <div style="text-align:center;margin:24px 0;">
        <a href="${setupUrl}" style="display:inline-block;background:#FF385C;color:#fff;font-size:15px;font-weight:700;padding:14px 32px;border-radius:999px;text-decoration:none;">
          ${tr("cta", lang)}
        </a>
      </div>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:24px 0;">
        <p style="margin:0 0 10px;font-size:14px;font-weight:600;color:#222;">${tr("nextStepsTitle", lang)}</p>
        <ul style="margin:0;padding-left:20px;font-size:14px;color:#555;line-height:1.8;">
          <li>${tr("step1", lang)}</li>
          <li>${tr("step2", lang)}</li>
          <li>${tr("step3", lang)}</li>
          <li>${tr("step4", lang)}</li>
        </ul>
      </div>

      <p style="margin:24px 0 0;font-size:13px;color:#999;line-height:1.5;">
        ${tr("helpNote", lang)}
      </p>
    </div>

    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">
        ${tr("footer", lang)}
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  await resend.emails.send({
    from: "Bedly <hello@bedly.io>",
    to: data.email,
    subject: tr("subject", lang),
    html,
  });
}
