import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import type { EmailLocale } from "./booking-confirmation";

// Self-contained localized copy for the team-invite email. Mirrors the
// pattern in payment-receipt.ts (no import of the UI i18n catalogue on
// the server). Every key MUST exist in all 4 locales.
const T = {
  subjectInvited:    { en: "You've been invited to {propertyName}",         it: "Sei stato invitato a {propertyName}",              de: "Du wurdest zu {propertyName} eingeladen",          fr: "Vous avez été invité à {propertyName}" },
  headerSubtitle:    { en: "Team Invitation",                               it: "Invito al Team",                                   de: "Team-Einladung",                                   fr: "Invitation à l'Équipe" },
  greeting:          { en: "Hi {name},",                                    it: "Ciao {name},",                                     de: "Hallo {name},",                                    fr: "Bonjour {name}," },
  bodyAdded:         { en: "You've been added as a",                        it: "Sei stato aggiunto come",                          de: "Du wurdest als",                                   fr: "Vous avez été ajouté en tant que" },
  bodyAt:            { en: "at {propertyName}.",                            it: "presso {propertyName}.",                           de: "bei {propertyName} hinzugefügt.",                  fr: "chez {propertyName}." },
  bodyAccess:        { en: "You can now access the dashboard to view and manage your tasks.", it: "Puoi ora accedere alla dashboard per visualizzare e gestire i tuoi compiti.", de: "Du kannst jetzt auf das Dashboard zugreifen, um deine Aufgaben einzusehen und zu verwalten.", fr: "Vous pouvez maintenant accéder au tableau de bord pour consulter et gérer vos tâches." },
  howToLoginTitle:   { en: "How to log in",                                 it: "Come accedere",                                    de: "So meldest du dich an",                            fr: "Comment se connecter" },
  howToLoginBody:    { en: "Open the dashboard, enter {email}, and we'll send a 6-digit code to this inbox to sign you in. No password needed.", it: "Apri la dashboard, inserisci {email} e ti invieremo un codice a 6 cifre in questa casella per accedere. Nessuna password necessaria.", de: "Öffne das Dashboard, gib {email} ein und wir senden dir einen 6-stelligen Code an dieses Postfach. Kein Passwort erforderlich.", fr: "Ouvrez le tableau de bord, saisissez {email} et nous vous enverrons un code à 6 chiffres dans cette boîte pour vous connecter. Aucun mot de passe requis." },
  ctaButton:         { en: "Log in to Dashboard",                           it: "Accedi alla Dashboard",                            de: "Zum Dashboard anmelden",                           fr: "Se connecter au tableau de bord" },
  ignoreNote:        { en: "If you didn't expect this invitation, you can ignore this email.", it: "Se non ti aspettavi questo invito, puoi ignorare questa email.", de: "Wenn du diese Einladung nicht erwartet hast, kannst du diese E-Mail ignorieren.", fr: "Si vous n'attendiez pas cette invitation, vous pouvez ignorer cet e-mail." },
  footerPoweredBy:   { en: "Powered by Bedly",                              it: "Powered by Bedly",                                 de: "Powered by Bedly",                                 fr: "Powered by Bedly" },
  questionsContact:  { en: "Questions? Contact",                            it: "Domande? Scrivi a",                                de: "Fragen? Kontaktieren Sie",                          fr: "Des questions ? Contactez" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type InviteTranslationKey = keyof typeof T;

function tr(key: InviteTranslationKey, locale: EmailLocale): string {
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

interface TeamInviteData {
  name: string;
  email: string;
  role: string;
  propertyName: string;
  loginUrl: string;
  /**
   * The inviting host's preferred language (raw value from
   * auth.user.user_metadata?.locale or property.default_language).
   * Normalized internally; falls back to "en" when absent or unsupported.
   *
   * NOTE: The invited collaborator has no language preference at invite time,
   * so we use the HOST's language. The caller (POST /api/team) reads
   * auth.user.user_metadata?.locale — set when the host changes language in
   * Settings → Account. If the host never set it, this will be undefined and
   * the email is sent in English.
   */
  language?: string | null;
}

export async function sendTeamInviteEmail(data: TeamInviteData) {
  if (!resend) {
    return;
  }

  const lang: EmailLocale = normalizeLocale(data.language);
  const bcp47 = LOCALE_TO_BCP47[lang];
  void bcp47; // available for date formatting if needed in future

  const { name, email, role, propertyName, loginUrl } = data;
  const safeName = escapeHtml(name);
  const safePropertyName = escapeHtml(propertyName);
  const safeRole = escapeHtml(role);

  const subject = tr("subjectInvited", lang).replace("{propertyName}", propertyName);

  const howToLoginBody = tr("howToLoginBody", lang).replace("{email}", `<strong>${email}</strong>`);

  // French typography: non-breaking space before : ; ! ?
  // (handled via the translation strings directly — no post-processing needed)

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#f5f0e8;font-family:'DM Sans',system-ui,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">

    <!-- Header -->
    <div style="background:#222;padding:32px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;">${safePropertyName}</h1>
      <p style="margin:8px 0 0;color:#999;font-size:14px;">${tr("headerSubtitle", lang)}</p>
    </div>

    <!-- Body -->
    <div style="padding:32px;">
      <p style="margin:0 0 16px;font-size:16px;color:#222;">${tr("greeting", lang).replace("{name}", safeName)}</p>

      <p style="margin:0 0 24px;font-size:15px;color:#555;line-height:1.6;">
        ${tr("bodyAdded", lang)} <strong>${safeRole}</strong> ${tr("bodyAt", lang).replace("{propertyName}", safePropertyName)}
        ${tr("bodyAccess", lang)}
      </p>

      <!-- How to log in -->
      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">${tr("howToLoginTitle", lang)}</p>
        <p style="margin:0 0 8px;font-size:14px;color:#222;line-height:1.6;">
          ${howToLoginBody}
        </p>
      </div>

      <!-- CTA -->
      <div style="text-align:center;margin:0 0 24px;">
        <a href="${loginUrl}" style="display:inline-block;background:#222;color:#fff;font-size:15px;font-weight:600;padding:14px 32px;border-radius:999px;text-decoration:none;">
          ${tr("ctaButton", lang)}
        </a>
      </div>

      <p style="margin:0;font-size:13px;color:#999;line-height:1.5;">
        ${tr("ignoreNote", lang)}
      </p>
    </div>

    <!-- Footer -->
    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0 0 8px;font-size:12px;color:#bbb;">
        ${safePropertyName} — ${tr("footerPoweredBy", lang)}
      </p>
      <p style="margin:0;font-size:12px;color:#bbb;">
        ${tr("questionsContact", lang)} <a href="mailto:hello@bedly.io" style="color:#FF385C">hello@bedly.io</a>
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  await resend.emails.send({
    from: "Bedly <team@bedly.io>",
    to: email,
    subject,
    html,
  });
}
