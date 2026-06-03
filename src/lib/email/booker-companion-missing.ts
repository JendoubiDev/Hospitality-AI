import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";

/**
 * T-1 exception nudge to the booker when one or more adult companions
 * on the booking still haven't completed registration.
 *
 * Debounced via `booker_notified_at` on a single booking_guests row
 * (the booker's own row) — at most one of these per booking lifetime.
 *
 * The CTA links to the stay portal /guests view, where the booker can
 * (a) re-share the per-guest token, (b) re-send the link, or (c) use
 * "Compila io" to enter the missing companion's data on their behalf.
 */
export async function sendBookerCompanionMissing(opts: {
  to: string;
  bookerName: string;
  propertyName: string;
  checkInDate: string;
  missingCount: number;
  dashboardUrl: string;
}) {
  if (!resend) return;

  const safeProperty = escapeHtml(opts.propertyName);
  const safeFirst = escapeHtml(opts.bookerName.split(" ")[0] || "ospite");
  const safeCheckIn = escapeHtml(opts.checkInDate);
  const safeUrl = escapeHtml(opts.dashboardUrl);
  const plural = opts.missingCount === 1 ? "ospite" : "ospiti";

  const subject = `Mancano ${opts.missingCount} ${plural} per ${opts.propertyName}`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safeProperty}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">Registrazione ospiti incompleta</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">⚠️</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">${opts.missingCount} ${plural} ancora da registrare</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">Check-in domani · ${safeCheckIn}</p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">Ciao ${safeFirst},</p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          A un giorno dal check-in a ${safeProperty} non tutti i tuoi ospiti hanno completato la registrazione documenti.
          Per la legge italiana (TULPS Art. 109) ogni persona che pernotta deve essere registrata prima dell'arrivo.
        </p>

        <div style="margin:24px 0">
          <a href="${safeUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            Gestisci gli ospiti mancanti
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            Dalla pagina puoi:<br>
            → Ricondividere il link via WhatsApp o email<br>
            → Compilare tu stesso i dati mancanti (Compila io)
          </p>
        </div>
      </div>
    </div>

    <div style="text-align:center;margin-top:24px;font-size:12px;color:#999">
      <p>${safeProperty} · Powered by Bedly</p>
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
