import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";
import type { EmailLocale } from "./booking-confirmation";

/**
 * T-1 exception nudge to the booker when one or more adult companions
 * on the booking still haven't completed registration.
 *
 * Debounced via `booker_notified_at` on a single booking_guests row
 * (the booker's own row) — at most one of these per booking lifetime.
 *
 * The CTA links to the stay portal /guests view, where the booker can
 * (a) re-share the per-guest token, (b) re-send the link, or (c) use
 * "Fill for them" to enter the missing companion's data on their behalf.
 *
 * Localized to EN / IT / DE / FR via the booker's preferred language field.
 * Falls back to "en" when absent or unsupported.
 */

// Every key MUST exist in all 4 locales — enforced by the `satisfies` cast.
const T = {
  subtitle:      { en: "Incomplete guest registration",           it: "Registrazione ospiti incompleta",                      de: "Unvollständige Gastregistrierung",                             fr: "Enregistrement client incomplet" },
  headingSing:   { en: "1 guest still to register",              it: "1 ospite ancora da registrare",                        de: "1 Gast noch zu registrieren",                                  fr: "1 client encore à enregistrer" },
  headingPlur:   { en: "{count} guests still to register",       it: "{count} ospiti ancora da registrare",                  de: "{count} Gäste noch zu registrieren",                           fr: "{count} clients encore à enregistrer" },
  checkInLine:   { en: "Check-in tomorrow · {date}",             it: "Check-in domani · {date}",                             de: "Check-in morgen · {date}",                                     fr: "Arrivée demain · {date}" },
  greeting:      { en: "Hello {name},",                          it: "Ciao {name},",                                         de: "Hallo {name},",                                                fr: "Bonjour {name}," },
  body:          { en: "One day before check-in at {property}, not all your guests have completed document registration. Under Italian law (TULPS Art. 109) every person staying overnight must be registered before arrival.", it: "A un giorno dal check-in a {property} non tutti i tuoi ospiti hanno completato la registrazione documenti. Per la legge italiana (TULPS Art. 109) ogni persona che pernotta deve essere registrata prima dell'arrivo.", de: "Einen Tag vor dem Check-in bei {property} haben nicht alle Ihre Gäste die Dokumentenregistrierung abgeschlossen. Nach italienischem Recht (TULPS Art. 109) muss jede übernachtende Person vor der Ankunft registriert werden.", fr: "À un jour de l'arrivée à {property}, tous vos clients n'ont pas complété l'enregistrement des documents. Selon la loi italienne (TULPS Art. 109), chaque personne qui séjourne doit être enregistrée avant l'arrivée." },
  cta:           { en: "Manage missing guests",                  it: "Gestisci gli ospiti mancanti",                         de: "Fehlende Gäste verwalten",                                     fr: "Gérer les clients manquants" },
  infoIntro:     { en: "From this page you can:",               it: "Dalla pagina puoi:",                                    de: "Auf dieser Seite können Sie:",                                 fr: "Depuis cette page vous pouvez :" },
  infoReshare:   { en: "→ Re-share the link via WhatsApp or email", it: "→ Ricondividere il link via WhatsApp o email",      de: "→ Den Link per WhatsApp oder E-Mail erneut teilen",            fr: "→ Repartager le lien via WhatsApp ou e-mail" },
  infoFill:      { en: "→ Fill in the missing data yourself (Fill for them)", it: "→ Compilare tu stesso i dati mancanti (Compila io)", de: "→ Die fehlenden Daten selbst ausfüllen (Für sie ausfüllen)", fr: "→ Saisir vous-même les données manquantes (Compléter pour eux)" },
  footer:        { en: "{property} · Powered by Bedly",          it: "{property} · Powered by Bedly",                        de: "{property} · Powered by Bedly",                                fr: "{property} · Powered by Bedly" },
  subjectSing:   { en: "1 guest missing for {property}",         it: "Manca 1 ospite per {property}",                        de: "1 Gast fehlt für {property}",                                  fr: "1 client manquant pour {property}" },
  subjectPlur:   { en: "{count} guests missing for {property}",  it: "Mancano {count} ospiti per {property}",                de: "{count} Gäste fehlen für {property}",                          fr: "{count} clients manquants pour {property}" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type BookerMissingKey = keyof typeof T;

function tr(key: BookerMissingKey, locale: EmailLocale): string {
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

export async function sendBookerCompanionMissing(opts: {
  to: string;
  bookerName: string;
  propertyName: string;
  checkInDate: string;
  missingCount: number;
  dashboardUrl: string;
  /** Booker's preferred language (raw value from guests.language; normalized internally). */
  language?: string | null;
}) {
  if (!resend) return;

  const lang = normalizeLocale(opts.language);
  const bcp47 = LOCALE_TO_BCP47[lang];

  const safeProperty = escapeHtml(opts.propertyName);
  const safeFirst = escapeHtml(opts.bookerName.split(" ")[0] || (lang === "de" ? "Gast" : lang === "fr" ? "client" : lang === "it" ? "ospite" : "guest"));
  const safeUrl = escapeHtml(opts.dashboardUrl);

  const formattedDate = new Date(`${opts.checkInDate}T00:00:00Z`).toLocaleDateString(bcp47, {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const isSingular = opts.missingCount === 1;

  const subject = isSingular
    ? tr("subjectSing", lang).replace("{property}", opts.propertyName)
    : tr("subjectPlur", lang).replace("{count}", String(opts.missingCount)).replace("{property}", opts.propertyName);

  const heading = isSingular
    ? tr("headingSing", lang)
    : tr("headingPlur", lang).replace("{count}", String(opts.missingCount));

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
        <div style="font-size:36px;margin-bottom:8px">⚠️</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${heading}</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">${tr("checkInLine", lang).replace("{date}", formattedDate)}</p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">${tr("greeting", lang).replace("{name}", safeFirst)}</p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          ${tr("body", lang).replace("{property}", safeProperty)}
        </p>

        <div style="margin:24px 0">
          <a href="${safeUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            ${tr("cta", lang)}
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            ${tr("infoIntro", lang)}<br>
            ${tr("infoReshare", lang)}<br>
            ${tr("infoFill", lang)}
          </p>
        </div>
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
