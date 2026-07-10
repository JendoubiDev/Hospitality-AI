import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import { enqueue } from "@/lib/queue/qstash";

/**
 * Hourly cron — releases access info to guests checking in within the next ~24h
 * (self-checkin + manifest-complete → access code; otherwise a completion
 * reminder). Configured in vercel.json: hourly.
 *
 * E-1 (audit): this is now an ENQUEUER. It publishes one QStash job per due
 * booking to /api/queue/access-info (which runs the shared
 * processAccessInfoBooking). Previously it did all bookings inline in one
 * invocation with per-booking SOAP/notification calls — that risks the 300s
 * wall as volume grows. The fan-out gives each booking its own bounded
 * invocation with retry/DLQ; the release path is idempotent so retries are safe.
 */
export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const admin = createAdminClient();

  const today = new Date();
  // +25h buffer to absorb cron drift and timezone edge cases
  const tomorrow = new Date(today.getTime() + 25 * 60 * 60 * 1000);
  const todayStr = today.toISOString().split("T")[0];
  const tomorrowStr = tomorrow.toISOString().split("T")[0];

  const { data: due, error: queryError } = await admin
    .from("bookings")
    .select("id")
    .in("checkin_status", ["pending", "ready"])
    .is("access_info_sent_at", null)
    .gte("check_in", todayStr)
    .lte("check_in", tomorrowStr);

  if (queryError) {
    console.error("[access-info-send] query error:", queryError);
    Sentry.captureException(queryError, { extra: { context: "cron/access-info-send:query", todayStr, tomorrowStr } });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const bookings = due ?? [];
  const hourBucket = new Date().toISOString().slice(0, 13); // dedup enqueues within the hour
  let enqueued = 0;
  for (const b of bookings) {
    try {
      await enqueue(
        "/api/queue/access-info",
        { bookingId: b.id },
        { deduplicationId: `access-${b.id}-${hourBucket}` },
      );
      enqueued++;
    } catch (e) {
      console.error("[access-info-send] enqueue failed for booking", b.id, e);
      Sentry.captureException(e, { extra: { context: "cron/access-info-send:enqueue", bookingId: b.id } });
    }
  }

  // E·N-1: total enqueue failure with work pending (unset QSTASH_TOKEN,
  // QStash outage) must be a non-2xx cron result, not a silent 200.
  if (enqueued === 0 && bookings.length > 0) {
    Sentry.captureMessage("access-info-send: ALL enqueues failed — queue misconfigured or down", {
      level: "error",
      extra: { due: bookings.length },
    });
    return NextResponse.json({ error: "All enqueues failed", due: bookings.length }, { status: 500 });
  }
  return NextResponse.json({ due: bookings.length, enqueued });
}
