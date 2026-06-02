import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** All states the dashboard renders. Drives badge tone and available actions. */
export type GuestState =
  | "pending"
  | "link_sent"
  | "opened"
  | "self_done"
  | "manual_done"
  | "minor_done";

/** Minimal shape needed to compute state. Aligns with booking_guests row fields
 *  used in the SELECT statements that feed dashboards and crons. */
export interface GuestStateInput {
  doc_upload_token: string | null;
  link_opened_at: string | null;
  document_id: string | null;
  submitted_by: string | null;
  is_minor: boolean;
}

/**
 * Single source of truth for "where is this guest in the funnel". Pure
 * function — input is what we already SELECT, no DB call. Used by:
 *   - GET /api/stay/[bookingId]/guests (dashboard data)
 *   - the BookerCard / CompanionCard / MinorCard UI
 *   - companion-reminders cron (only sends to rows in 'pending'/'link_sent'/'opened')
 *   - isBookingFullyReady() (all rows in *_done before access-info release)
 *
 * The order of checks matters: submitted_by wins over link_opened_at wins over
 * doc_upload_token wins over default 'pending'.
 */
export function deriveGuestState(input: GuestStateInput): GuestState {
  if (input.submitted_by === "self") return "self_done";
  if (input.submitted_by === "booker") return "manual_done";
  if (input.submitted_by === "booker_minor") return "minor_done";
  if (input.link_opened_at && !input.document_id) return "opened";
  if (input.doc_upload_token) return "link_sent";
  return "pending";
}

/**
 * Convenience: a row is "done" once any of the terminal *_done states is set.
 * Used by isBookingFullyReady() and the dashboard progress counter.
 */
export function isGuestDone(state: GuestState): boolean {
  return state === "self_done" || state === "manual_done" || state === "minor_done";
}

/**
 * Compliance gate: every booking_guests row must be in a terminal *_done
 * state for the booking to be considered "ready" — i.e. access code
 * release, Alloggiati submission, host check-in flagging.
 */
export async function isBookingFullyReady(
  admin: SupabaseClient<Database>,
  bookingId: string,
): Promise<boolean> {
  const { data: rows } = await admin
    .from("booking_guests")
    .select("doc_upload_token, link_opened_at, document_id, submitted_by, is_minor")
    .eq("booking_id", bookingId);
  const all = rows ?? [];
  if (all.length === 0) return false;
  return all.every((r) =>
    isGuestDone(
      deriveGuestState({
        doc_upload_token: r.doc_upload_token as string | null,
        link_opened_at: r.link_opened_at as string | null,
        document_id: r.document_id as string | null,
        submitted_by: r.submitted_by as string | null,
        is_minor: !!r.is_minor,
      }),
    ),
  );
}
