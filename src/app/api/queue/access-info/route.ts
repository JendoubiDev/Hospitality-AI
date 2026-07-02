import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyQStash } from "@/lib/queue/qstash";
import { processAccessInfoBooking, ACCESS_INFO_SELECT } from "@/lib/checkin/access-info-release";

export const maxDuration = 60;

/**
 * E-1: QStash worker — processes ONE due booking's access-info release
 * (self-checkin + manifest gate → release code, or send the completion
 * reminder). Enqueued by the access-info-send cron so the SOAP/notification
 * work per booking isn't bound to a single 300s invocation. Idempotent
 * (releaseAccessCodeIfReady early-returns once sent; reminder has a 22h dedup),
 * so a duplicate delivery is safe. Signature-verified (public URL).
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const valid = await verifyQStash(request, rawBody);
  if (!valid) {
    return NextResponse.json({ error: "Invalid or missing QStash signature" }, { status: 401 });
  }

  let bookingId: string;
  try {
    bookingId = (JSON.parse(rawBody) as { bookingId?: string }).bookingId ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  if (!bookingId) {
    return NextResponse.json({ error: "bookingId required" }, { status: 400 });
  }

  const admin = createAdminClient();
  // Re-fetch as still-due (not yet released). If it was released between enqueue
  // and delivery, ack so QStash doesn't retry.
  const { data: booking } = await admin
    .from("bookings")
    .select(ACCESS_INFO_SELECT)
    .eq("id", bookingId)
    .in("checkin_status", ["pending", "ready"])
    .is("access_info_sent_at", null)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ ok: true, skipped: "not due" });
  }

  try {
    const result = await processAccessInfoBooking(admin, booking);
    return NextResponse.json({ ok: result.status !== "failed", status: result.status, reason: result.reason });
  } catch (err) {
    Sentry.captureException(err, { extra: { context: "queue/access-info", bookingId } });
    console.error("[queue/access-info]", bookingId, err);
    return NextResponse.json({ ok: false, error: "internal" });
  }
}
