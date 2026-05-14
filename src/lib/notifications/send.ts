import { resend } from "@/lib/email/resend";
import { safeFromName } from "@/lib/email/sanitize-from";
import { logNotificationDelivery } from "./delivery-logger";
import { renderNotification } from "./render";
import type { NotificationLang, NotificationVariables, TemplateKey } from "./types";

export interface SendNotificationOpts {
  key: TemplateKey;
  lang: NotificationLang;
  vars: NotificationVariables;
  /** Recipient email address */
  to: string;
  /** Optional override for the "from" display name (defaults to propertyName) */
  fromName?: string;
  /** Supabase property ID for delivery logging */
  propertyId?: string | null;
}

export interface SendNotificationResult {
  subject: string;
  /** True when the email was dispatched; false when Resend is not configured */
  sent: boolean;
}

/**
 * Render and send a guest-facing notification email via Resend.
 *
 * - Uses `booking@bedly.io` as the sender address (matching the existing
 *   booking-confirmation pattern).
 * - Logs delivery status to `notification_delivery_logs` via delivery-logger.
 * - Safe to call when RESEND_API_KEY is not set (returns `sent: false`).
 */
export async function sendNotification(
  opts: SendNotificationOpts
): Promise<SendNotificationResult> {
  const { subject, html, text } = renderNotification(opts.key, opts.lang, opts.vars);

  if (!resend) {
    await logNotificationDelivery({
      propertyId: opts.propertyId,
      channel: "email",
      category: opts.key,
      recipient: opts.to,
      status: "skipped",
      provider: "resend",
      errorMessage: "RESEND_API_KEY not set",
    });
    return { subject, sent: false };
  }

  const fromDisplay = safeFromName(opts.fromName ?? opts.vars.propertyName);
  const startedAt = Date.now();

  try {
    await resend.emails.send({
      from: `${fromDisplay} <booking@bedly.io>`,
      to: opts.to,
      subject,
      html,
      text,
    });

    await logNotificationDelivery({
      propertyId: opts.propertyId,
      channel: "email",
      category: opts.key,
      recipient: opts.to,
      status: "sent",
      provider: "resend",
      latencyMs: Date.now() - startedAt,
    });

    return { subject, sent: true };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown error sending notification";

    await logNotificationDelivery({
      propertyId: opts.propertyId,
      channel: "email",
      category: opts.key,
      recipient: opts.to,
      status: "failed",
      provider: "resend",
      errorMessage,
      latencyMs: Date.now() - startedAt,
    });

    // Re-throw so the caller (scheduler / webhook handler) can decide whether
    // to retry.
    throw new Error(`[sendNotification] ${opts.key} to ${opts.to} failed: ${errorMessage}`);
  }
}
