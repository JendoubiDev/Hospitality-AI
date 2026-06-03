import { resend } from "./resend";
import { escapeHtml } from "@/lib/utils/html-escape";
import { safeFromName } from "./sanitize-from";

/**
 * Confirmation email fired the first time a booker submits Step 4 Consent
 * on the stay-portal wizard. Gives the booker a stable re-entry point
 * (link to the portal home or, for multi-guest bookings, the dedicated
 * /stay/[id]/guests dashboard) — important on mobile where the in-app
 * redirect after submit isn't always reliable.
 *
 * Idempotency: the manifest PATCH route already only stamps
 * precheckin_completed_at once, and we send this email only from inside
 * that conditional block. Re-submits are no-ops here.
 */
export async function sendBookerCheckinConfirmation(opts: {
  to: string;
  bookerName: string;
  propertyName: string;
  bookingRef: string;
  checkInDate: string;
  portalUrl: string;
  manageGuestsUrl: string | null; // null for single-guest bookings
  missingGuestCount: number;
}) {
  if (!resend) return;

  const safeProperty = escapeHtml(opts.propertyName);
  const safeFirst = escapeHtml(opts.bookerName.split(" ")[0] || "ospite");
  const safeRef = escapeHtml(opts.bookingRef);
  const safeCheckIn = escapeHtml(opts.checkInDate);
  const safePortalUrl = escapeHtml(opts.portalUrl);
  const safeManageUrl = opts.manageGuestsUrl
    ? escapeHtml(opts.manageGuestsUrl)
    : null;

  const subject = `Check-in confermato · ${opts.propertyName}`;

  const missingNote =
    opts.missingGuestCount > 0
      ? `<p style="font-size:14px;color:#92400E;margin:0 0 20px;line-height:1.6;background:#FFFBEB;border:1px solid #FCD34D;border-radius:12px;padding:14px">
          Mancano ancora ${opts.missingGuestCount} ${opts.missingGuestCount === 1 ? "ospite" : "ospiti"} da registrare. Apri il pannello qui sotto per inviare il link.
         </p>`
      : "";

  const manageBtn = safeManageUrl
    ? `<div style="margin:24px 0">
        <a href="${safeManageUrl}" style="display:block;background:#FF385C;color:#fff;text-align:center;padding:16px;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px">
          Gestisci ospiti del check-in
        </a>
       </div>`
    : "";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5">
  <div style="max-width:560px;margin:0 auto;padding:40px 20px">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0">${safeProperty}</h1>
      <p style="font-size:13px;color:#888;margin:4px 0 0">${safeRef} · Check-in ${safeCheckIn}</p>
    </div>

    <div style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08)">
      <div style="background:#10B981;padding:24px;text-align:center">
        <div style="font-size:36px;margin-bottom:8px">✓</div>
        <h2 style="color:#fff;font-size:20px;font-weight:700;margin:0">Check-in completato</h2>
        <p style="color:rgba(255,255,255,0.92);font-size:14px;margin:8px 0 0">I tuoi dati sono stati registrati</p>
      </div>

      <div style="padding:24px">
        <p style="font-size:15px;color:#333;margin:0 0 16px;line-height:1.6">Ciao ${safeFirst},</p>
        <p style="font-size:14px;color:#666;margin:0 0 20px;line-height:1.6">
          Il tuo check-in per ${safeProperty} è stato salvato.
          Puoi tornare al portale del soggiorno in qualsiasi momento dal link qui sotto per modificare i dati o vedere le informazioni di accesso quando saranno disponibili.
        </p>

        ${missingNote}
        ${manageBtn}

        <div style="margin:24px 0">
          <a href="${safePortalUrl}" style="display:block;background:#1a1a1a;color:#fff;text-align:center;padding:14px;border-radius:12px;text-decoration:none;font-weight:600;font-size:15px">
            Apri il portale soggiorno
          </a>
        </div>

        <div style="background:#f8f8f8;border-radius:12px;padding:16px;margin:20px 0">
          <p style="font-size:13px;color:#666;margin:0;line-height:1.6">
            Conserva questa email — il link al portale è la tua chiave di accesso a info Wi-Fi, regole della casa, e link condivisibili per gli altri ospiti.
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
