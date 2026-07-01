import { resend } from "./resend";
import { safeFromName } from "./sanitize-from";
import { generateGuideToken } from "@/lib/guide-token";
import { escapeHtml } from "@/lib/utils/html-escape";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the review-request email. Mirrors the
// pattern in payment-receipt.ts (no import of the UI i18n catalogue on the
// server). Every key MUST exist in all 4 locales.
const T = {
  subject:          { en: "How was your stay at {propertyName}?",     it: "Com'è stato il tuo soggiorno a {propertyName}?",        de: "Wie war Ihr Aufenthalt in {propertyName}?",         fr: "Comment s'est passé votre séjour à {propertyName} ?" },
  howWasYourStay:   { en: "How was your stay?",                        it: "Com'è stato il tuo soggiorno?",                         de: "Wie war Ihr Aufenthalt?",                           fr: "Comment s'est passé votre séjour ?" },
  greeting:         { en: "Hi {name}, thank you for staying at {propertyName}!", it: "Ciao {name}, grazie per aver soggiornato a {propertyName}!", de: "Hallo {name}, danke für Ihren Aufenthalt in {propertyName}!", fr: "Bonjour {name}, merci d'avoir séjourné à {propertyName} !" },
  wonderfulTime:    { en: "We hope you had a wonderful time.",          it: "Speriamo che tu abbia trascorso un soggiorno meraviglioso.", de: "Wir hoffen, Sie hatten eine wunderbare Zeit.",      fr: "Nous espérons que vous avez passé un merveilleux moment." },
  loveToHear:       { en: "We'd love to hear about your experience. It only takes 30 seconds.", it: "Ci piacerebbe sapere com'è andata. Bastano solo 30 secondi.", de: "Wir würden gerne von Ihren Erfahrungen hören. Es dauert nur 30 Sekunden.", fr: "Nous aimerions connaître votre avis. Cela ne prend que 30 secondes." },
  rateYourStay:     { en: "Rate your stay",                             it: "Valuta il tuo soggiorno",                               de: "Bewerten Sie Ihren Aufenthalt",                     fr: "Évaluez votre séjour" },
  feedbackHelps:    { en: "Your feedback helps us improve and helps other travelers find us.", it: "Il tuo feedback ci aiuta a migliorare e aiuta altri viaggiatori a trovarci.", de: "Ihr Feedback hilft uns, uns zu verbessern, und hilft anderen Reisenden, uns zu finden.", fr: "Votre avis nous aide à nous améliorer et aide d'autres voyageurs à nous trouver." },
  questionsContact: { en: "Questions? Contact",                         it: "Domande? Scrivi a",                                     de: "Fragen? Kontaktieren Sie",                          fr: "Des questions ? Contactez" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

function tr(key: keyof typeof T, locale: EmailLocale): string {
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

interface ReviewRequestData {
  guestName: string;
  guestEmail: string;
  bookingId: string;
  propertyName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  /** Guest's preferred language (raw value from guests.language; normalized
   *  internally). Falls back to "en" when absent or unsupported. */
  language?: string | null;
}

export async function sendReviewRequest(data: ReviewRequestData) {
  if (!resend) return;

  const lang: EmailLocale = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

  let reviewUrl = `${baseUrl}/review/${data.bookingId}`;
  try {
    const token = generateGuideToken(data.bookingId);
    reviewUrl = `${baseUrl}/review/${data.bookingId}?token=${token}`;
  } catch {
    // GUIDE_TOKEN_SECRET not set — review link will 401
  }

  const firstName = data.guestName.split(" ")[0];
  const safePropertyName = escapeHtml(data.propertyName);
  const safeFirstName = escapeHtml(firstName);
  const safeRoomName = escapeHtml(data.roomName);

  const greeting = tr("greeting", lang)
    .replace("{name}", safeFirstName)
    .replace("{propertyName}", safePropertyName);

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:520px;margin:0 auto;padding:40px 20px">

    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:22px;font-weight:800;color:#1a1a1a;margin:0">${safePropertyName}</h1>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="padding:32px 24px;text-align:center">
        <div style="font-size:40px;margin-bottom:16px">&#11088;&#11088;&#11088;&#11088;&#11088;</div>
        <h2 style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0">${tr("howWasYourStay", lang)}</h2>
        <p style="font-size:14px;color:#666;margin:12px 0 0;line-height:1.6">
          ${greeting}
          ${tr("wonderfulTime", lang)}
        </p>
        <p style="font-size:14px;color:#666;margin:8px 0 24px;line-height:1.6">
          ${tr("loveToHear", lang)}
        </p>

        <a href="${reviewUrl}" style="display:inline-block;background:#FF385C;color:#fff;text-align:center;padding:14px 40px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
          ${tr("rateYourStay", lang)}
        </a>
      </div>

      <div style="background:#f8f8f8;padding:16px 24px;border-top:1px solid #eee;text-align:center">
        <p style="font-size:12px;color:#888;margin:0">
          ${safeRoomName} &middot; ${escapeHtml(formatDate(data.checkIn, bcp47))} - ${escapeHtml(formatDate(data.checkOut, bcp47))}
        </p>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px">
      <p style="font-size:12px;color:#999">
        ${tr("feedbackHelps", lang)}
      </p>
      <p style="font-size:12px;color:#999">
        ${tr("questionsContact", lang)} <a href="mailto:hello@bedly.io" style="color:#FF385C">hello@bedly.io</a>
      </p>
    </div>
  </div>
</body>
</html>`;

  const subject = tr("subject", lang).replace("{propertyName}", data.propertyName);

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <reviews@bedly.io>`,
    to: data.guestEmail,
    subject,
    html,
  });
}

function formatDate(dateStr: string, bcp47: string): string {
  return new Date(dateStr).toLocaleDateString(bcp47, {
    day: "numeric",
    month: "short",
  });
}
