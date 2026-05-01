import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";
import { t as translate, type Locale } from "@/lib/i18n/translations";

const SUPPORTED_LOCALES: Locale[] = ["en", "it", "de", "fr"];

function pickLocale(raw: string | null | undefined): Locale {
  if (!raw) return "en";
  const lower = raw.toLowerCase() as Locale;
  return (SUPPORTED_LOCALES as string[]).includes(lower) ? lower : "en";
}

export async function sendVerificationLink(data: {
  guestName: string;
  guestEmail: string;
  token: string;
  propertyName: string;
  roomName: string;
  checkIn: string;
  /**
   * Booking locale, picked from guests.language by the caller
   * (createVerificationRequest). Falls back to English if missing or
   * unsupported. Surfaced in two places: the email copy itself, and the
   * `?lang=` query param on the verify URL so the page can render in the
   * same language without a second round-trip.
   */
  locale?: string;
}) {
  if (!resend) return;

  const locale = pickLocale(data.locale);
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
  const verifyUrl = `${baseUrl}/verify/${encodeURIComponent(data.token)}?lang=${locale}`;

  const safePropertyName = escapeHtml(data.propertyName);
  const safeFirstName = escapeHtml(data.guestName.split(" ")[0] || "Guest");
  const safeRoomName = escapeHtml(data.roomName);
  const safeCheckIn = escapeHtml(data.checkIn);

  const subject = tt("verifyEmail.subject").replace("{property}", data.propertyName);
  const heroSubtitle = tt("verifyEmail.heroSubtitle").replace("{property}", safePropertyName);
  const greeting = tt("verifyEmail.greeting").replace("{name}", safeFirstName);
  const body = tt("verifyEmail.body")
    .replace("{room}", safeRoomName)
    .replace("{checkIn}", safeCheckIn);

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safePropertyName}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">${tt("verifyEmail.heading")}</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">🔐</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${tt("verifyEmail.heroTitle")}</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">
          ${heroSubtitle}
        </p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">
          ${greeting}
        </p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          ${body}
        </p>

        <div style="margin:24px 0">
          <a href="${verifyUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            ${tt("verifyEmail.cta")}
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            <strong>${tt("verifyEmail.checklistTitle")}</strong><br>
            → ${tt("verifyEmail.checklist1")}<br>
            → ${tt("verifyEmail.checklist2")}<br>
            → ${tt("verifyEmail.checklist3")}
          </p>
        </div>

        <p style="font-size:12px;color:#999;margin:16px 0 0;line-height:1.5">
          🔒 ${tt("verifyEmail.gdpr")}
        </p>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${safePropertyName}</p>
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
