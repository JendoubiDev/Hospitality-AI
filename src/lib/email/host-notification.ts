import { resend } from "./resend";
import { safeFromName } from "./sanitize-from";
import { escapeHtml } from "@/lib/utils/html-escape";
import type { EmailLocale } from "./booking-confirmation";

// Localized host-facing notification emails (new booking, new guest message).
// Mirrors the payment-receipt.ts pattern: per-key EN/IT/DE/FR copy enforced at
// compile time. Recipient locale = the host's own UI language.
const T = {
  greeting:          { en: "Hi {name},",            it: "Ciao {name},",            de: "Hallo {name},",           fr: "Bonjour {name}," },
  bookingSubject:    { en: "New booking · #{ref}",  it: "Nuova prenotazione · #{ref}", de: "Neue Buchung · #{ref}", fr: "Nouvelle réservation · #{ref}" },
  bookingHeading:    { en: "You have a new booking", it: "Hai una nuova prenotazione", de: "Sie haben eine neue Buchung", fr: "Vous avez une nouvelle réservation" },
  bookingLine:       { en: "{guest} booked {room}.", it: "{guest} ha prenotato {room}.", de: "{guest} hat {room} gebucht.", fr: "{guest} a réservé {room}." },
  reference:         { en: "Reference",             it: "Riferimento",             de: "Referenz",                fr: "Référence" },
  messageSubject:    { en: "New message from {guest}", it: "Nuovo messaggio da {guest}", de: "Neue Nachricht von {guest}", fr: "Nouveau message de {guest}" },
  messageHeading:    { en: "New guest message",     it: "Nuovo messaggio dall'ospite", de: "Neue Gastnachricht",   fr: "Nouveau message d'un client" },
  messageLine:       { en: "{guest} sent you a message:", it: "{guest} ti ha inviato un messaggio:", de: "{guest} hat Ihnen eine Nachricht gesendet:", fr: "{guest} vous a envoyé un message :" },
  cancelSubject:     { en: "Booking cancelled · #{ref}", it: "Prenotazione annullata · #{ref}", de: "Buchung storniert · #{ref}", fr: "Réservation annulée · #{ref}" },
  cancelHeading:     { en: "A booking was cancelled", it: "Una prenotazione è stata annullata", de: "Eine Buchung wurde storniert", fr: "Une réservation a été annulée" },
  cancelLine:        { en: "{guest}'s booking has been cancelled.", it: "La prenotazione di {guest} è stata annullata.", de: "Die Buchung von {guest} wurde storniert.", fr: "La réservation de {guest} a été annulée." },
  reviewSubject:     { en: "New {rating}★ review", it: "Nuova recensione {rating}★", de: "Neue {rating}★-Bewertung", fr: "Nouvel avis {rating}★" },
  reviewHeading:     { en: "You got a new review", it: "Hai ricevuto una nuova recensione", de: "Sie haben eine neue Bewertung", fr: "Vous avez reçu un nouvel avis" },
  reviewLine:        { en: "{guest} left a {rating}-star review.", it: "{guest} ha lasciato una recensione da {rating} stelle.", de: "{guest} hat eine {rating}-Sterne-Bewertung hinterlassen.", fr: "{guest} a laissé un avis {rating} étoiles." },
  viewInDashboard:   { en: "Open in dashboard",     it: "Apri nel gestionale",     de: "Im Dashboard öffnen",     fr: "Ouvrir dans le tableau de bord" },
  footer:            { en: "You're receiving this because you manage {property} on Bedly.", it: "Ricevi questa email perché gestisci {property} su Bedly.", de: "Sie erhalten diese E-Mail, weil Sie {property} auf Bedly verwalten.", fr: "Vous recevez cet e-mail car vous gérez {property} sur Bedly." },
  managePrefs:       { en: "Manage notification settings", it: "Gestisci le preferenze di notifica", de: "Benachrichtigungen verwalten", fr: "Gérer les préférences de notification" },
} as const satisfies Record<string, Record<EmailLocale, string>>;

type HostTranslationKey = keyof typeof T;

function tr(key: HostTranslationKey, locale: EmailLocale): string {
  return T[key][locale] ?? T[key].en;
}

function normalizeLocale(raw: string | null | undefined): EmailLocale {
  return raw === "it" || raw === "de" || raw === "fr" ? raw : "en";
}

function baseUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
}

/** Shared HTML shell: heading + body rows + a single primary CTA + footer. */
function shell(opts: {
  lang: EmailLocale;
  hostName: string | null | undefined;
  propertyName: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
}): string {
  const { lang, hostName, propertyName, heading, bodyHtml, ctaLabel, ctaUrl } = opts;
  const greeting = hostName
    ? `<p style="font-size:15px;color:#1a1a1a;margin:0 0 16px">${tr("greeting", lang).replace("{name}", escapeHtml(hostName))}</p>`
    : "";
  return `
<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:520px;margin:0 auto;padding:40px 20px">
    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);padding:28px 24px">
      <h1 style="font-size:20px;font-weight:800;color:#1a1a1a;margin:0 0 16px">${heading}</h1>
      ${greeting}
      ${bodyHtml}
      <a href="${ctaUrl}" style="display:inline-block;margin-top:20px;background:#FF385C;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:9999px">${ctaLabel}</a>
    </div>
    <div style="text-align:center;margin-top:20px;font-size:12px;color:#999">
      <p style="margin:0 0 4px">${tr("footer", lang).replace("{property}", escapeHtml(propertyName))}</p>
      <p style="margin:0"><a href="${baseUrl()}/manager/settings/notifications" style="color:#888">${tr("managePrefs", lang)}</a></p>
    </div>
  </div>
</body>
</html>`;
}

async function send(to: string, propertyName: string, subject: string, html: string) {
  if (!resend) return;
  await resend.emails.send({
    from: `${safeFromName(propertyName)} <notifications@bedly.io>`,
    to,
    subject,
    html,
  });
}

export async function sendHostBookingEmail(data: {
  to: string;
  language?: string | null;
  hostName?: string | null;
  propertyName: string;
  guestName: string | null;
  roomName: string | null;
  bookingRef: string;
  bookingId: string;
}) {
  const lang = normalizeLocale(data.language);
  const guest = escapeHtml((data.guestName && data.guestName.trim()) || "Guest");
  const room = escapeHtml((data.roomName && data.roomName.trim()) || "—");
  const bodyHtml = `
    <p style="font-size:15px;color:#1a1a1a;margin:0 0 12px">${tr("bookingLine", lang).replace("{guest}", `<strong>${guest}</strong>`).replace("{room}", `<strong>${room}</strong>`)}</p>
    <p style="font-size:13px;color:#666;margin:0">${tr("reference", lang)}: <strong style="font-family:monospace">#${escapeHtml(data.bookingRef)}</strong></p>`;
  const html = shell({
    lang,
    hostName: data.hostName,
    propertyName: data.propertyName,
    heading: tr("bookingHeading", lang),
    bodyHtml,
    ctaLabel: tr("viewInDashboard", lang),
    ctaUrl: `${baseUrl()}/manager/bookings/${data.bookingId}`,
  });
  await send(data.to, data.propertyName, tr("bookingSubject", lang).replace("{ref}", data.bookingRef), html);
}

export async function sendHostMessageEmail(data: {
  to: string;
  language?: string | null;
  hostName?: string | null;
  propertyName: string;
  guestName: string | null;
  preview: string;
  bookingId: string | null;
}) {
  const lang = normalizeLocale(data.language);
  const guest = (data.guestName && data.guestName.trim()) || "Guest";
  const bodyHtml = `
    <p style="font-size:15px;color:#1a1a1a;margin:0 0 12px">${tr("messageLine", lang).replace("{guest}", `<strong>${escapeHtml(guest)}</strong>`)}</p>
    <blockquote style="margin:0;padding:12px 16px;background:#f8f8f8;border-left:3px solid #FF385C;border-radius:6px;font-size:14px;color:#444">${escapeHtml(data.preview)}</blockquote>`;
  const inboxUrl = data.bookingId
    ? `${baseUrl()}/manager/inbox?booking=${encodeURIComponent(data.bookingId)}`
    : `${baseUrl()}/manager/inbox`;
  const html = shell({
    lang,
    hostName: data.hostName,
    propertyName: data.propertyName,
    heading: tr("messageHeading", lang),
    bodyHtml,
    ctaLabel: tr("viewInDashboard", lang),
    ctaUrl: inboxUrl,
  });
  await send(data.to, data.propertyName, tr("messageSubject", lang).replace("{guest}", guest), html);
}

export async function sendHostCancellationEmail(data: {
  to: string;
  language?: string | null;
  hostName?: string | null;
  propertyName: string;
  guestName: string | null;
  bookingRef: string;
  bookingId: string;
}) {
  const lang = normalizeLocale(data.language);
  const guest = escapeHtml((data.guestName && data.guestName.trim()) || "Guest");
  const bodyHtml = `
    <p style="font-size:15px;color:#1a1a1a;margin:0 0 12px">${tr("cancelLine", lang).replace("{guest}", `<strong>${guest}</strong>`)}</p>
    <p style="font-size:13px;color:#666;margin:0">${tr("reference", lang)}: <strong style="font-family:monospace">#${escapeHtml(data.bookingRef)}</strong></p>`;
  const html = shell({
    lang,
    hostName: data.hostName,
    propertyName: data.propertyName,
    heading: tr("cancelHeading", lang),
    bodyHtml,
    ctaLabel: tr("viewInDashboard", lang),
    ctaUrl: `${baseUrl()}/manager/bookings/${data.bookingId}`,
  });
  await send(data.to, data.propertyName, tr("cancelSubject", lang).replace("{ref}", data.bookingRef), html);
}

export async function sendHostReviewEmail(data: {
  to: string;
  language?: string | null;
  hostName?: string | null;
  propertyName: string;
  guestName: string | null;
  rating: number;
}) {
  const lang = normalizeLocale(data.language);
  const guest = escapeHtml((data.guestName && data.guestName.trim()) || "Guest");
  const rating = String(Math.max(1, Math.min(5, Math.round(data.rating))));
  const bodyHtml = `
    <p style="font-size:15px;color:#1a1a1a;margin:0 0 12px">${tr("reviewLine", lang).replace("{guest}", `<strong>${guest}</strong>`).replace("{rating}", rating)}</p>`;
  const html = shell({
    lang,
    hostName: data.hostName,
    propertyName: data.propertyName,
    heading: tr("reviewHeading", lang),
    bodyHtml,
    ctaLabel: tr("viewInDashboard", lang),
    ctaUrl: `${baseUrl()}/manager/reviews`,
  });
  await send(data.to, data.propertyName, tr("reviewSubject", lang).replace("{rating}", rating), html);
}
