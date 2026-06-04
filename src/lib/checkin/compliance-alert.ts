import { sendSlackForProperty } from "@/lib/slack";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AlertBooking {
  id: string;
  ref: string;
  propertyId: string;
  propertyName: string;
}

export interface AlertFailure {
  provider: string;
  error?: string;
  needsManual?: boolean;
}

/**
 * Notify the host that a compliance submission failed, exactly once per booking
 * (dedup via bookings.compliance_alert_sent_at). The booking stays eligible for
 * the hourly retry; this just surfaces the failure so the host can act.
 *
 * Email to host is Slack-only for now — adding email would require resolving
 * the host's email from the property owner, which needs an extra DB join not
 * yet wired up here. Filed as a concern for a follow-up.
 */
export async function alertHostComplianceFailure(
  booking: AlertBooking,
  failures: AlertFailure[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>,
): Promise<void> {
  const { data } = await admin
    .from("bookings")
    .select("compliance_alert_sent_at")
    .eq("id", booking.id)
    .maybeSingle();

  if (data?.compliance_alert_sent_at) return;

  const lines = failures
    .map(
      (f) =>
        `• ${f.provider}: ${f.needsManual ? "invio manuale richiesto" : (f.error ?? "errore sconosciuto")}`,
    )
    .join("\n");

  const text =
    `:warning: Registrazione ospiti non riuscita per *${booking.propertyName}* (prenotazione ${booking.ref}).\n` +
    `${lines}\n` +
    `Il codice d'accesso NON è stato rilasciato. Verrà ritentato automaticamente; oppure rilascia manualmente dal dettaglio prenotazione.`;

  try {
    await sendSlackForProperty(booking.propertyId, text, "error");
  } catch (err) {
    console.error("[compliance-alert] slack failed:", err);
  }

  await admin
    .from("bookings")
    .update({ compliance_alert_sent_at: new Date().toISOString() })
    .eq("id", booking.id);
}
