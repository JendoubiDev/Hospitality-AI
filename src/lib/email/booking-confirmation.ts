import { resend } from "./resend";
import { generateGuideToken } from "@/lib/guide-token";
import { safeFromName } from "./sanitize-from";
import { formatMoney, type BookingCurrency } from "@/lib/currency";

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type EmailLocale = "en" | "it" | "de" | "fr";
export type CheckinType = "self" | "concierge";

// Self-contained translations for transactional emails. We intentionally
// do NOT import src/lib/i18n/translations.ts here — that module is sized
// for the UI bundle and React-context use; transactional templates run
// server-side and shouldn't drag the whole catalogue in.
//
// Every key MUST be present in all 4 locales; the test
// (src/lib/email/__tests__/booking-confirmation.test.ts) enforces this so
// a future fr-only string can't ship without ja/de/it equivalents.
export const T = {
  subjectPrefix: {
    en: "Booking Confirmed",
    it: "Prenotazione confermata",
    de: "Buchung bestätigt",
    fr: "Réservation confirmée",
  },
  headerSubtitle: {
    en: "Booking Confirmation",
    it: "Conferma di prenotazione",
    de: "Buchungsbestätigung",
    fr: "Confirmation de réservation",
  },
  bannerConfirmed: {
    en: "Booking Confirmed!",
    it: "Prenotazione confermata!",
    de: "Buchung bestätigt!",
    fr: "Réservation confirmée !",
  },
  bannerPending: {
    en: "One more step",
    it: "Un altro passaggio",
    de: "Nur noch ein Schritt",
    fr: "Une dernière étape",
  },
  thankYou: {
    en: "Thank you,",
    it: "Grazie,",
    de: "Vielen Dank,",
    fr: "Merci,",
  },
  pendingSubcopy: {
    en: "Verify your email to confirm the booking.",
    it: "Verifica la tua email per confermare la prenotazione.",
    de: "Bestätigen Sie Ihre E-Mail-Adresse, um die Buchung abzuschliessen.",
    fr: "Vérifiez votre e-mail pour confirmer la réservation.",
  },
  verifyCtaCopy: {
    en: "Click below to confirm",
    it: "Clicca qui sotto per confermare che",
    de: "Klicken Sie unten, um zu bestätigen, dass",
    fr: "Cliquez ci-dessous pour confirmer que",
  },
  verifyCtaSuffix: {
    en: "is yours. The link expires in 6 hours.",
    it: "è il tuo indirizzo. Il link scade tra 6 ore.",
    de: "Ihnen gehört. Der Link läuft in 6 Stunden ab.",
    fr: "est bien à vous. Le lien expire dans 6 heures.",
  },
  verifyButton: {
    en: "Verify my email",
    it: "Verifica la mia email",
    de: "E-Mail bestätigen",
    fr: "Vérifier mon e-mail",
  },
  bookingReference: {
    en: "Booking Reference",
    it: "Codice prenotazione",
    de: "Buchungsnummer",
    fr: "Numéro de réservation",
  },
  roomLabel: {
    en: "Room",
    it: "Camera",
    de: "Zimmer",
    fr: "Chambre",
  },
  nightSingular: {
    en: "night",
    it: "notte",
    de: "Nacht",
    fr: "nuit",
  },
  nightPlural: {
    en: "nights",
    it: "notti",
    de: "Nächte",
    fr: "nuits",
  },
  checkIn: {
    en: "Check-in",
    it: "Check-in",
    de: "Check-in",
    fr: "Arrivée",
  },
  checkOut: {
    en: "Check-out",
    it: "Check-out",
    de: "Check-out",
    fr: "Départ",
  },
  afterTime: {
    en: "After",
    it: "Dopo le",
    de: "Ab",
    fr: "À partir de",
  },
  beforeTime: {
    en: "Before",
    it: "Entro le",
    de: "Bis",
    fr: "Avant",
  },
  roomLine: {
    en: "Room",
    it: "Camera",
    de: "Zimmer",
    fr: "Chambre",
  },
  total: {
    en: "Total",
    it: "Totale",
    de: "Gesamt",
    fr: "Total",
  },
  stayPortalTitle: {
    en: "All the info you need for your stay",
    it: "Tutte le informazioni per il tuo soggiorno",
    de: "Alle Infos für Ihren Aufenthalt",
    fr: "Toutes les infos pour votre séjour",
  },
  stayPortalSubtitle: {
    en: "Wi-Fi, house rules, access code, local tips — all in one place.",
    it: "Wi-Fi, regole della casa, codice d'accesso e consigli locali — tutto in un unico posto.",
    de: "WLAN, Hausregeln, Zugangscode, lokale Tipps — alles an einem Ort.",
    fr: "Wi-Fi, règlement intérieur, code d'accès et bons plans — tout au même endroit.",
  },
  stayPortalCta: {
    en: "View your stay portal",
    it: "Vai al portale del tuo soggiorno",
    de: "Zum Aufenthalts-Portal",
    fr: "Voir le portail de votre séjour",
  },
  whatHappensNext: {
    en: "What happens next?",
    it: "Cosa succede ora?",
    de: "Was passiert als Nächstes?",
    fr: "Que se passe-t-il ensuite ?",
  },
  bulletCheckinForm: {
    en: "Complete your check-in form before arrival",
    it: "Completa il modulo di check-in prima dell'arrivo",
    de: "Füllen Sie das Check-in-Formular vor der Anreise aus",
    fr: "Remplissez votre formulaire de check-in avant l'arrivée",
  },
  // Self check-in — the access code appears in the stay portal 24h before.
  // No promise of WhatsApp delivery (we don't ship that integration).
  bulletAccessCodeSelf: {
    en: "Your access code will appear in your stay portal 24h before check-in",
    it: "Il codice d'accesso comparirà nel portale del tuo soggiorno 24h prima del check-in",
    de: "Ihr Zugangscode erscheint 24 Std. vor dem Check-in im Aufenthalts-Portal",
    fr: "Votre code d'accès apparaîtra dans votre portail de séjour 24 h avant l'arrivée",
  },
  // Concierge / front-desk — no access code; host meets the guest.
  bulletConciergeWelcome: {
    en: "Your host will welcome you in person at check-in",
    it: "Il tuo host ti accoglierà di persona al check-in",
    de: "Ihr Gastgeber empfängt Sie persönlich beim Check-in",
    fr: "Votre hôte vous accueillera en personne à votre arrivée",
  },
  bulletDigitalGuide: {
    en: "Digital guide with local tips available anytime",
    it: "Guida digitale con consigli locali sempre disponibile",
    de: "Digitaler Gästeführer mit lokalen Tipps jederzeit verfügbar",
    fr: "Guide digital avec bons plans locaux disponible à tout moment",
  },
  chatPrompt: {
    en: "Have a question before your stay?",
    it: "Hai una domanda prima del soggiorno?",
    de: "Haben Sie vor Ihrer Anreise eine Frage?",
    fr: "Une question avant votre séjour ?",
  },
  chatButton: {
    en: "Chat with your host",
    it: "Chatta con il tuo host",
    de: "Mit Ihrem Gastgeber chatten",
    fr: "Discuter avec votre hôte",
  },
  cancelLink: {
    en: "Need to cancel? Click here",
    it: "Devi cancellare? Clicca qui",
    de: "Stornieren? Hier klicken",
    fr: "Annuler ? Cliquez ici",
  },
  footerQuestions: {
    en: "Questions? Reply to this email or",
    it: "Domande? Rispondi a questa email o",
    de: "Fragen? Antworten Sie auf diese E-Mail oder",
    fr: "Des questions ? Répondez à cet e-mail ou",
  },
  footerChatLink: {
    en: "chat with us",
    it: "chatta con noi",
    de: "chatten Sie mit uns",
    fr: "discutez avec nous",
  },
  touristTax: {
    en: "Tourist tax",
    it: "Tassa di soggiorno",
    de: "Kurtaxe",
    fr: "Taxe de séjour",
  },
  touristTaxOnsite: {
    en: "Tourist tax {amount} — to be paid at the property.",
    it: "Tassa di soggiorno {amount} — da pagare in struttura.",
    de: "Kurtaxe {amount} — vor Ort zu bezahlen.",
    fr: "Taxe de séjour {amount} — à régler sur place.",
  },
} as const satisfies Record<string, Record<EmailLocale, string>>;

export type EmailTranslationKey = keyof typeof T;

function tr(key: EmailTranslationKey, locale: EmailLocale): string {
  const entry = T[key];
  return entry[locale] ?? entry.en;
}

interface BookingEmailData {
  guestName: string;
  guestEmail: string;
  bookingRef: string;
  bookingId: string;
  roomName: string;
  roomEmoji: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  total: number;
  extras: Array<{ name: string; price: number }>;
  propertyName: string;
  propertyAddress: string;
  /** When set, a "Verify your email" call-to-action is prepended to the email body. */
  emailVerificationToken?: string;
  /** Guest's preferred language. Falls back to "en" when not provided. */
  language?: EmailLocale;
  /** Property's check-in type — drives the "what happens next" copy.
   *  "self": guest unlocks via code → access code line.
   *  "concierge": host meets guest → in-person welcome line (no code).
   *  Defaults to "self" for the legacy callers. */
  checkinType?: CheckinType;
  /** Property's configured check-in / check-out times (HH:MM, 24h).
   *  Default to "15:00" / "11:00" — same as the manager settings default. */
  checkInTime?: string;
  checkOutTime?: string;
  /** Property currency. Defaults to EUR so existing callers need no changes. */
  currency?: BookingCurrency;
  /** City-tax snapshot from the booking row. Undefined/null = no tax. */
  cityTaxAmount?: number | null;
  cityTaxCollect?: "online" | "onsite" | null;
}

export async function sendBookingConfirmation(data: BookingEmailData) {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const lang: EmailLocale = data.language ?? "en";
  const currency: BookingCurrency = data.currency ?? "EUR";
  const checkinType: CheckinType = data.checkinType ?? "self";
  const checkInTime = data.checkInTime ?? "15:00";
  const checkOutTime = data.checkOutTime ?? "11:00";

  // C-03: Generate a signed, time-limited token for the guest guide link.
  // The same token also authenticates the stay portal (/stay/[bookingId])
  // which is now the primary guest-facing page for the whole stay.
  let guideUrl = `${baseUrl}/guide/${data.bookingId}`;
  // CTA in the email goes directly to the check-in wizard, not the portal home.
  let stayPortalUrl = `${baseUrl}/stay/${data.bookingId}/check-in`;
  // C-1: the guest chat read path (/api/messages GET) now requires the same
  // signed token, so the chat link must carry it too.
  let chatUrl = `${baseUrl}/chat/${data.bookingId}`;
  try {
    const token = generateGuideToken(data.bookingId);
    guideUrl = `${baseUrl}/guide/${data.bookingId}?token=${token}`;
    stayPortalUrl = `${baseUrl}/stay/${data.bookingId}/check-in?token=${token}`;
    chatUrl = `${baseUrl}/chat/${data.bookingId}?token=${token}`;
  } catch {
    // GUIDE_TOKEN_SECRET not set — links will require token on arrival
  }

  const extrasHtml = data.extras.length > 0
    ? data.extras.map((e) => `<tr><td style="padding:8px 0;color:#666">${escapeHtml(e.name)}</td><td style="padding:8px 0;text-align:right;font-weight:600">${escapeHtml(formatMoney(e.price, currency, { decimals: 2 }))}</td></tr>`).join("")
    : "";

  const cityTaxOnlineHtml =
    data.cityTaxCollect === "online" && Number(data.cityTaxAmount) > 0
      ? `<tr><td style="padding:8px 0;color:#666">${escapeHtml(tr("touristTax", lang))}</td><td style="padding:8px 0;text-align:right;font-weight:600">${escapeHtml(formatMoney(Number(data.cityTaxAmount), currency, { decimals: 2 }))}</td></tr>`
      : "";

  const cityTaxOnsiteHtml =
    data.cityTaxCollect === "onsite" && Number(data.cityTaxAmount) > 0
      ? `<p style="font-size:12px;color:#888;margin:8px 0 0">${escapeHtml(tr("touristTaxOnsite", lang).replace("{amount}", formatMoney(Number(data.cityTaxAmount), currency, { decimals: 2 })))}</p>`
      : "";

  // The middle bullet flips on checkin_type: self → access code in portal
  // (no WhatsApp promise — we don't ship that integration), concierge →
  // host meets the guest in person (no code at all).
  const middleBullet = checkinType === "concierge"
    ? tr("bulletConciergeWelcome", lang)
    : tr("bulletAccessCodeSelf", lang);

  const nightWord = data.nights > 1 ? tr("nightPlural", lang) : tr("nightSingular", lang);

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">

    <!-- Header -->
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${escapeHtml(data.propertyName)}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">${tr("headerSubtitle", lang)}</p>
    </div>

    <!-- Main Card -->
    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">

      <!-- Success Banner -->
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">${data.emailVerificationToken ? "⏳" : "✓"}</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${data.emailVerificationToken ? tr("bannerPending", lang) : tr("bannerConfirmed", lang)}</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">
          ${data.emailVerificationToken ? tr("pendingSubcopy", lang) : `${tr("thankYou", lang)} ${escapeHtml(data.guestName.split(" ")[0])}!`}
        </p>
      </div>

      ${data.emailVerificationToken ? `
      <!-- Email verification CTA -->
      <div style="padding:24px;text-align:center;background:#fff8ef;border-bottom:1px solid #eee">
        <p style="font-size:14px;color:#1a1a1a;margin:0 0 12px">
          ${tr("verifyCtaCopy", lang)} <strong>${escapeHtml(data.guestEmail)}</strong> ${tr("verifyCtaSuffix", lang)}
        </p>
        <a href="${baseUrl}/verify-email?token=${encodeURIComponent(data.emailVerificationToken)}"
           style="display:inline-block;background:#FF385C;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700">
          ${tr("verifyButton", lang)}
        </a>
      </div>
      ` : ""}

      <!-- Booking Details -->
      <div style="padding:24px">

        <!-- Booking Ref -->
        <div style="text-align:center;margin-bottom:24px">
          <span style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#888">${tr("bookingReference", lang)}</span>
          <div style="font-size:24px;font-weight:800;color:#1a1a1a;font-family:monospace;margin-top:4px">#${escapeHtml(data.bookingRef)}</div>
        </div>

        <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px" />

        <!-- Room -->
        <div style="margin-bottom:20px">
          <span style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#888">${tr("roomLabel", lang)}</span>
          <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
            <span style="font-size:28px">${escapeHtml(data.roomEmoji)}</span>
            <div>
              <div style="font-weight:700;color:#1a1a1a">${escapeHtml(data.roomName)}</div>
              <div style="font-size:13px;color:#888">${escapeHtml(data.nights)} ${nightWord}</div>
            </div>
          </div>
        </div>

        <!-- Dates -->
        <div style="display:flex;gap:12px;margin-bottom:20px">
          <div style="flex:1;background:#f8f8f8;border-radius:12px;padding:12px">
            <div style="font-size:11px;text-transform:uppercase;color:#888;font-weight:600">${tr("checkIn", lang)}</div>
            <div style="font-weight:700;color:#1a1a1a;margin-top:4px">${escapeHtml(formatDateEmail(data.checkIn, lang))}</div>
            <div style="font-size:12px;color:#888">${tr("afterTime", lang)} ${escapeHtml(checkInTime)}</div>
          </div>
          <div style="flex:1;background:#f8f8f8;border-radius:12px;padding:12px">
            <div style="font-size:11px;text-transform:uppercase;color:#888;font-weight:600">${tr("checkOut", lang)}</div>
            <div style="font-weight:700;color:#1a1a1a;margin-top:4px">${escapeHtml(formatDateEmail(data.checkOut, lang))}</div>
            <div style="font-size:12px;color:#888">${tr("beforeTime", lang)} ${escapeHtml(checkOutTime)}</div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid #eee;margin:0 0 16px" />

        <!-- Price Breakdown -->
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:8px 0;color:#666">${tr("roomLine", lang)} (${escapeHtml(data.nights)} × ${nightWord})</td>
            <td style="padding:8px 0;text-align:right;font-weight:600">${escapeHtml(formatMoney(data.total - data.extras.reduce((s, e) => s + e.price, 0) - (data.cityTaxCollect === "online" && data.cityTaxAmount ? data.cityTaxAmount : 0), currency, { decimals: 2 }))}</td>
          </tr>
          ${extrasHtml}
          ${cityTaxOnlineHtml}
          <tr>
            <td colspan="2"><hr style="border:none;border-top:1px solid #eee;margin:8px 0" /></td>
          </tr>
          <tr>
            <td style="padding:8px 0;font-weight:700;font-size:16px;color:#1a1a1a">${tr("total", lang)}</td>
            <td style="padding:8px 0;text-align:right;font-weight:800;font-size:20px;color:#FF385C">${escapeHtml(formatMoney(data.total, currency, { decimals: 2 }))}</td>
          </tr>
        </table>
        ${cityTaxOnsiteHtml}
      </div>

      <!-- Stay Portal CTA -->
      <div style="background:#fff8f9;padding:20px 24px;border-top:1px solid #eee;text-align:center">
        <p style="font-size:14px;color:#1a1a1a;font-weight:700;margin:0 0 6px">${tr("stayPortalTitle", lang)}</p>
        <p style="font-size:13px;color:#666;margin:0 0 14px">${tr("stayPortalSubtitle", lang)}</p>
        <a href="${stayPortalUrl}"
           style="display:inline-block;background:#FF385C;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px">
          ${tr("stayPortalCta", lang)} →
        </a>
      </div>

      <!-- What's Next -->
      <div style="background:#f8f8f8;padding:20px 24px;border-top:1px solid #eee">
        <div style="font-weight:700;font-size:14px;color:#1a1a1a;margin-bottom:12px">${tr("whatHappensNext", lang)}</div>
        <div style="font-size:13px;color:#666;line-height:2">
          → <a href="${stayPortalUrl}" style="color:#FF385C">${tr("bulletCheckinForm", lang)}</a><br>
          → ${middleBullet}<br>
          → <a href="${guideUrl}" style="color:#FF385C">${tr("bulletDigitalGuide", lang)}</a>
        </div>
      </div>

      <!-- Chat Button -->
      <div style="padding:20px 24px;border-top:1px solid #eee;text-align:center">
        <div style="font-size:13px;color:#666;margin-bottom:12px">${tr("chatPrompt", lang)}</div>
        <a href="${escapeHtml(chatUrl)}" style="display:inline-block;background:#FF385C;color:#fff;text-align:center;padding:14px 32px;border-radius:12px;text-decoration:none;font-weight:700;font-size:14px">
          💬 ${tr("chatButton", lang)}
        </a>
      </div>

      <!-- Cancel link -->
      <div style="padding:16px 24px;border-top:1px solid #eee;text-align:center">
        <a href="${baseUrl}/booking/cancel?ref=${data.bookingRef}" style="font-size:12px;color:#999;text-decoration:underline">
          ${tr("cancelLink", lang)}
        </a>
      </div>
    </div>

    <!-- Footer -->
    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${escapeHtml(data.propertyName)} · ${escapeHtml(data.propertyAddress)}</p>
      <p>${tr("footerQuestions", lang)} <a href="${escapeHtml(chatUrl)}" style="color:#FF385C">${tr("footerChatLink", lang)}</a>.</p>
    </div>
  </div>
</body>
</html>`;

  if (!resend) {
    return;
  }

  const attachments: { filename: string; content: Buffer }[] = [];

  await resend.emails.send({
    from: `${safeFromName(data.propertyName)} <booking@bedly.io>`,
    to: data.guestEmail,
    subject: `${tr("subjectPrefix", lang)} — #${data.bookingRef} | ${data.propertyName}`,
    html,
    attachments,
  });
}

const LOCALE_TO_BCP47: Record<EmailLocale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

/**
 * Exported so the rendered email body can be asserted in tests without
 * also exporting the whole rendering pipeline.
 */
export function formatDateEmail(dateStr: string, locale: EmailLocale = "en"): string {
  return new Date(dateStr).toLocaleDateString(LOCALE_TO_BCP47[locale], {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
