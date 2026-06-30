import type { SupabaseClient } from "@supabase/supabase-js";
import { sendBookingConfirmation } from "./booking-confirmation";

/**
 * Transactional email outbox (audit E-2).
 *
 * enqueueEmail() records send-intent durably right after the booking is created.
 * dispatchEmailOutbox() (called best-effort via after() on the request, and by
 * the dispatch cron for retries) claims each due row atomically, sends it, and
 * either marks it sent or schedules a backed-off retry. The claim makes the
 * immediate dispatch and the cron mutually exclusive — an email is sent once.
 */

export type OutboxKind = "booking_confirmation";

const MAX_ATTEMPTS = 6;
const LEASE_MS = 10 * 60 * 1000; // a claimed ('sending') row is reclaimable after this

// kind → sender. The stored payload is exactly the sender's params object.
const SENDERS: Record<OutboxKind, (payload: Record<string, unknown>) => Promise<unknown>> = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  booking_confirmation: (p) => sendBookingConfirmation(p as any),
};

type OutboxRow = {
  id: string;
  kind: OutboxKind;
  booking_id: string | null;
  payload: Record<string, unknown>;
  attempts: number;
};

/** Durably record an email to be sent. Idempotent per (kind, booking_id). */
export async function enqueueEmail(
  admin: SupabaseClient,
  args: { kind: OutboxKind; bookingId: string | null; payload: Record<string, unknown> }
): Promise<void> {
  await admin
    .from("email_outbox")
    .upsert(
      {
        kind: args.kind,
        booking_id: args.bookingId,
        payload: args.payload,
        status: "pending",
        next_attempt_at: new Date().toISOString(),
      },
      { onConflict: "kind,booking_id", ignoreDuplicates: true }
    );
}

/** Send one claimed row; mark sent on success or back off on failure. */
async function dispatchRow(admin: SupabaseClient, row: OutboxRow): Promise<boolean> {
  const nowMs = Date.now();
  // Atomic claim: succeeds only if the row is still due (pending/failed, or a
  // 'sending' lease that has expired). Sets a fresh lease so a concurrent
  // dispatcher (cron vs the request's after()) can't also send it.
  const { data: claimed } = await admin
    .from("email_outbox")
    .update({
      status: "sending",
      attempts: row.attempts + 1,
      next_attempt_at: new Date(nowMs + LEASE_MS).toISOString(),
    })
    .eq("id", row.id)
    .in("status", ["pending", "failed", "sending"])
    .lte("next_attempt_at", new Date(nowMs).toISOString())
    .select("id")
    .maybeSingle();
  if (!claimed) return false; // lost the claim race

  try {
    const sender = SENDERS[row.kind];
    if (!sender) throw new Error(`Unknown outbox kind: ${row.kind}`);
    await sender(row.payload);
    await admin
      .from("email_outbox")
      .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
      .eq("id", row.id);
    return true;
  } catch (err) {
    const attempts = row.attempts + 1;
    const exhausted = attempts >= MAX_ATTEMPTS;
    // Exponential backoff capped at 60 min: 2,4,8,16,32,60.
    const backoffMin = Math.min(60, 2 ** attempts);
    await admin
      .from("email_outbox")
      .update({
        status: "failed",
        last_error: err instanceof Error ? err.message.slice(0, 500) : String(err),
        // Exhausted rows are parked far in the future so the dispatcher skips them.
        next_attempt_at: new Date(
          Date.now() + (exhausted ? 100 * 365 * 24 * 60 * 60 * 1000 : backoffMin * 60 * 1000)
        ).toISOString(),
      })
      .eq("id", row.id);
    return false;
  }
}

/**
 * Dispatch due outbox rows. Pass bookingId for the immediate per-booking send
 * (request after()), or omit for the catch-up cron.
 */
export async function dispatchEmailOutbox(
  admin: SupabaseClient,
  opts: { bookingId?: string; limit?: number } = {}
): Promise<{ sent: number; processed: number }> {
  const nowIso = new Date().toISOString();
  let q = admin
    .from("email_outbox")
    .select("id, kind, booking_id, payload, attempts")
    .in("status", ["pending", "failed", "sending"])
    .lte("next_attempt_at", nowIso)
    .lt("attempts", MAX_ATTEMPTS)
    .order("next_attempt_at", { ascending: true })
    .limit(opts.limit ?? 50);
  if (opts.bookingId) q = q.eq("booking_id", opts.bookingId);

  const { data: rows } = await q;
  let sent = 0;
  for (const row of (rows ?? []) as OutboxRow[]) {
    if (await dispatchRow(admin, row)) sent++;
  }
  return { sent, processed: (rows ?? []).length };
}
