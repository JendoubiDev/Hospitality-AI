import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the host-payment-model email. Mirrors the
// pattern in payment-receipt.ts (no import of the UI i18n catalogue on the
// server). Every key MUST exist in all 4 locales.
const T = {
  subject:          { en: "How payments work on Bedly",                     it: "Come funzionano i pagamenti su Bedly",           de: "Wie Zahlungen auf Bedly funktionieren",             fr: "Comment fonctionnent les paiements sur Bedly" },
  tagline:          { en: "Booking, simplified.",                            it: "Prenotazioni, semplificate.",                    de: "Buchungen, vereinfacht.",                           fr: "Réservations, simplifiées." },
  greeting:         { en: "Hi {name},",                                     it: "Ciao {name},",                                  de: "Hallo {name},",                                     fr: "Bonjour {name}," },
  intro:            { en: "A quick note about how guest payments work on Bedly — we want this to be clear from day one.", it: "Una nota veloce su come funzionano i pagamenti degli ospiti su Bedly — vogliamo che sia chiaro fin dall’inizio.", de: "Eine kurze Info darüber, wie Gastzahlungen auf Bedly funktionieren — das soll von Anfang an transparent sein.", fr: "Une note rapide sur le fonctionnement des paiements des hôtes sur Bedly — nous voulons que ce soit clair dès le premier jour." },
  directTitle:      { en: "You get paid directly. Bedly never holds your money.", it: "Ricevi i pagamenti direttamente. Bedly non trattiene mai il tuo denaro.", de: "Sie werden direkt bezahlt. Bedly hält Ihr Geld nie zurück.", fr: "Vous êtes payé directement. Bedly ne retient jamais votre argent." },
  directBody:       { en: "When a guest books {property}, the payment goes straight from their card to your connected Stripe account — in your currency, on your timeline. No middleman, no payout delays from us, no hidden booking fees.", it: "Quando un ospite prenota {property}, il pagamento va direttamente dalla sua carta al tuo account Stripe collegato — nella tua valuta, nei tuoi tempi. Nessun intermediario, nessun ritardo nel versamento da parte nostra, nessuna commissione nascosta.", de: "Wenn ein Gast {property} bucht, geht die Zahlung direkt von seiner Karte auf Ihr verbundenes Stripe-Konto — in Ihrer Währung, nach Ihrem Zeitplan. Kein Mittelsmann, keine Auszahlungsverzögerungen von uns, keine versteckten Gebühren.", fr: "Lorsqu’un hôte réserve {property}, le paiement va directement de sa carte à votre compte Stripe connecté — dans votre devise, selon votre calendrier. Pas d’intermédiaire, pas de délai de versement de notre part, pas de frais de réservation cachés." },
  practiceTitle:    { en: "What that means in practice",                    it: "Cosa significa in pratica",                      de: "Was das in der Praxis bedeutet",                    fr: "Ce que cela signifie en pratique" },
  stripeFees:       { en: "<strong>Stripe fees</strong> (typically 1.4% + &euro;0.25 in the EU) come out of each booking, not on top of it", it: "<strong>Le commissioni Stripe</strong> (solitamente 1,4 % + &euro;0,25 nell’UE) vengono detratte da ogni prenotazione, non aggiunte", de: "<strong>Stripe-Gebühren</strong> (typischerweise 1,4 % + &euro;0,25 in der EU) werden von jeder Buchung abgezogen, nicht dazu addiert", fr: "<strong>Les frais Stripe</strong> (généralement 1,4 % + &euro;0,25 dans l’UE) sont déduits de chaque réservation, pas ajoutés" },
  refunds:          { en: "<strong>Refunds, chargebacks and disputes</strong> are managed from your Stripe Dashboard — we give you the tools, you keep the control", it: "<strong>Rimborsi, storni e contestazioni</strong> vengono gestiti dalla tua Dashboard Stripe — ti forniamo gli strumenti, tu mantieni il controllo", de: "<strong>Rückerstattungen, Chargebacks und Streitfälle</strong> werden über Ihr Stripe-Dashboard verwaltet — wir geben Ihnen die Werkzeuge, Sie behalten die Kontrolle", fr: "<strong>Les remboursements, contestations et litiges</strong> sont gérés depuis votre tableau de bord Stripe — nous vous donnons les outils, vous gardez le contrôle" },
  vat:              { en: "<strong>VAT and local taxes</strong> are your responsibility, as they would be with any direct booking", it: "<strong>IVA e tasse locali</strong> sono di tua responsabilità, come per qualsiasi prenotazione diretta", de: "<strong>Mehrwertsteuer und lokale Steuern</strong> liegen in Ihrer Verantwortung, wie bei jeder Direktbuchung", fr: "<strong>La TVA et les taxes locales</strong> sont de votre responsabilité, comme pour toute réservation directe" },
  subscription:     { en: "<strong>Bedly charges only your monthly subscription</strong> — never a per-booking fee", it: "<strong>Bedly addebita solo il tuo abbonamento mensile</strong> — mai una commissione per prenotazione", de: "<strong>Bedly berechnet nur Ihr monatliches Abonnement</strong> — niemals eine Gebühr pro Buchung", fr: "<strong>Bedly facture uniquement votre abonnement mensuel</strong> — jamais de frais par réservation" },
  ctaLabel:         { en: "Open billing settings",                          it: "Apri impostazioni di fatturazione",              de: "Abrechnungseinstellungen öffnen",              fr: "Ouvrir les paramètres de facturation" },
  footer:           { en: "If something here is unclear, just reply to this email — we read every message. The full details live in our", it: "Se qualcosa non è chiaro, rispondi a questa email — leggiamo ogni messaggio. I dettagli completi si trovano nei nostri", de: "Wenn etwas unklar ist, antworten Sie einfach auf diese E-Mail — wir lesen jede Nachricht. Die vollständigen Details finden Sie in unseren", fr: "Si quelque chose n’est pas clair, répondez simplement à cet e-mail — nous lisons chaque message. Les détails complets se trouvent dans nos" },
  termsLink:        { en: "Terms of Service",                               it: "Termini di Servizio",                            de: "Nutzungsbedingungen",                               fr: "Conditions Générales d’Utilisation" },
  termsSection:     { en: "section 4",                                      it: "sezione 4",                                     de: "Abschnitt 4",                                       fr: "section 4" },
  contactLine:      { en: "Bedly — hello@bedly.io",                   it: "Bedly — hello@bedly.io",                   de: "Bedly — hello@bedly.io",                       fr: "Bedly — hello@bedly.io" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type HostPaymentModelKey = keyof typeof T;

function tr(key: HostPaymentModelKey, locale: EmailLocale): string {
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

interface HostPaymentModelData {
  email: string;
  hostName?: string;
  propertyName?: string;
  /** Host's preferred language (raw value e.g. from properties.default_language;
   *  normalized internally). Falls back to "en" when absent or unsupported. */
  language?: string | null;
}

export async function sendHostPaymentModelEmail(data: HostPaymentModelData) {
  if (!resend) return;

  const lang: EmailLocale = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const billingUrl = `${baseUrl}/manager/settings/billing`;
  const firstName = data.hostName?.split(" ")[0] || "there";
  const safeFirstName = escapeHtml(firstName);
  const safeProperty = escapeHtml(data.propertyName || "your property");
  const sentDate = new Date().toLocaleDateString(bcp47, { day: "numeric", month: "long", year: "numeric" });

  const subject = tr("subject", lang);

  await resend.emails.send({
    from: "Bedly <hello@bedly.io>",
    to: data.email,
    subject,
    html: `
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

      <p style="margin:0 0 16px;font-size:15px;color:#555;line-height:1.6;">
        ${tr("intro", lang)}
      </p>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:20px 0;">
        <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#222;">
          ${tr("directTitle", lang)}
        </p>
        <p style="margin:0;font-size:14px;color:#555;line-height:1.6;">
          ${tr("directBody", lang).replace("{property}", safeProperty)}
        </p>
      </div>

      <p style="margin:20px 0 8px;font-size:14px;font-weight:600;color:#222;">${tr("practiceTitle", lang)}</p>
      <ul style="margin:0 0 20px;padding-left:20px;font-size:14px;color:#555;line-height:1.8;">
        <li>${tr("stripeFees", lang)}</li>
        <li>${tr("refunds", lang)}</li>
        <li>${tr("vat", lang)}</li>
        <li>${tr("subscription", lang)}</li>
      </ul>

      <div style="text-align:center;margin:24px 0;">
        <a href="${billingUrl}" style="display:inline-block;background:#FF385C;color:#fff;font-size:15px;font-weight:700;padding:14px 32px;border-radius:999px;text-decoration:none;">
          ${tr("ctaLabel", lang)}
        </a>
      </div>

      <p style="margin:24px 0 0;font-size:13px;color:#999;line-height:1.5;">
        ${tr("footer", lang)} <a href="${baseUrl}/terms" style="color:#FF385C;text-decoration:none;">${tr("termsLink", lang)}</a>, ${tr("termsSection", lang)}.
      </p>

      <p style="margin:16px 0 0;font-size:11px;color:#ccc;">${sentDate}</p>
    </div>

    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">
        ${tr("contactLine", lang)}
      </p>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}
