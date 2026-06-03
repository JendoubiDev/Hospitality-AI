import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";

/**
 * T-3 / T-1 / T-0 nudge to an incomplete companion guest.
 *
 * Sent by /api/cron/companion-reminders once per tier per row (gated by
 * reminder_t3_sent_at / reminder_t1_sent_at / reminder_d0_sent_at). The
 * three tiers share copy with only a sharper subject line at T-0.
 *
 * Italian-only for v1 — matches sendGuestDocLink which is also EN/IT-mix
 * until the booking-email i18n sweep (#195 Phase 3). Companions on this
 * code path are predominantly Italian-resident guests (TULPS pipeline),
 * which is why IT is the safer default.
 */
export async function sendCompanionReminder(opts: {
  to: string;
  uploadUrl: string;
  propertyName: string;
  checkInDate: string;
  guestName: string;
  daysToCheckIn: number;
}) {
  if (!resend) return;

  const safeProperty = escapeHtml(opts.propertyName);
  const safeFirst = escapeHtml(opts.guestName.split(" ")[0] || "ospite");
  const safeCheckIn = escapeHtml(opts.checkInDate);
  const safeUrl = escapeHtml(opts.uploadUrl);

  const subject =
    opts.daysToCheckIn === 0
      ? `Oggi è il check-in a ${opts.propertyName} — completa la registrazione`
      : `Promemoria: completa la registrazione per ${opts.propertyName}`;

  const urgency =
    opts.daysToCheckIn === 0
      ? "Il check-in è <strong>oggi</strong> — completa subito la registrazione per evitare ritardi all'arrivo."
      : opts.daysToCheckIn === 1
        ? "Il check-in è <strong>domani</strong>. Bastano 30 secondi per completare la registrazione."
        : `Mancano <strong>${opts.daysToCheckIn} giorni</strong> al tuo arrivo. Completa la registrazione documenti per non farti trovare impreparato.`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safeProperty}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">Registrazione ospite</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#FF385C;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">⏰</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">Promemoria documenti</h2>
        <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:8px 0 0">Check-in ${safeCheckIn}</p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">Ciao ${safeFirst},</p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          Per il tuo soggiorno a ${safeProperty} ti chiediamo di completare la registrazione documenti. ${urgency}
        </p>

        <div style="margin:24px 0">
          <a href="${safeUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
            Completa la registrazione
          </a>
        </div>

        <p style="font-size:12px;color:#999;margin:16px 0 0;line-height:1.5">
          🔒 Il link scade 14 giorni dopo l'emissione. Solo ${safeProperty} vedrà i tuoi dati.
        </p>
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
