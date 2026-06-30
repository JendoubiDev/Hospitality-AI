import { NextRequest, NextResponse, after } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { submitBooking } from "@/lib/actions/booking";
import { createAdminClient } from "@/lib/supabase/admin";
import { dispatchEmailOutbox } from "@/lib/email/outbox";
import { guestBookingSchema } from "@/lib/validations";
import { auditLog } from "@/lib/audit-log";
import { notifySlack, notifySlackForHost } from "@/lib/slack";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";
import { getPropertyByRoomId } from "@/lib/supabase/get-property-id";
import { requireLimitForProperty } from "@/lib/plans/server";

export async function POST(request: NextRequest) {
  try {
    // E2E bypass for the per-IP volume cap only — the full suite drives well
    // over 10 bookings from one IP inside the 15-min window. Opt-in env,
    // double-locked against Vercel production. Both the IP volume cap and the
    // per-room+dates+email 60s dedup are skipped under it: the seeded
    // returning-guest specs re-submit identical keys on rapid local re-runs,
    // and the DB room+dates EXCLUSION constraint (never bypassed) is the real
    // guard against duplicate/overlapping bookings either way.
    const e2eBypass = isE2ERateLimitBypass();

    // Rate limit: 10 bookings per 15 minutes per IP
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    if (!e2eBypass) {
      const rl = await rateLimit(`booking:${ip}`, 10, 15 * 60 * 1000);
      if (!rl.success) {
        return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
      }
    }

    const body = await request.json();
    const parsed = guestBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    // Idempotency: check for duplicate booking (same room + dates + guest email within 60s)
    if (!e2eBypass) {
      const idempotencyKey = `${parsed.data.room_id}:${parsed.data.check_in}:${parsed.data.check_out}:${parsed.data.guest?.email}`;
      const dupCheck = await rateLimit(`booking-dedup:${idempotencyKey}`, 1, 60 * 1000);
      if (!dupCheck.success) {
        return NextResponse.json({ error: "Duplicate booking detected. Please wait before trying again." }, { status: 409 });
      }
    }

    // Plan limit: maxBookingsPerMonth — derive property from room_id (public route, no session).
    // getPropertyByRoomId() also tags the Sentry scope (owner_id + property_id)
    // so any error captured downstream routes to the right pilot Slack channel.
    const bookingProperty = await getPropertyByRoomId(parsed.data.room_id);
    if (bookingProperty) {
      const limitGate = await requireLimitForProperty(bookingProperty.id, "bookings_month");
      if (limitGate) {
        // #319: limitGate's body is host-framed ("Your Free plan allows up to
        // N bookings… Upgrade…") — correct for the authenticated manager, but
        // this is the PUBLIC booking path. Never leak the host's billing tier
        // (or an "upgrade" CTA aimed at the wrong person) to a guest. Alert the
        // host so they don't silently lose the booking, and return a generic
        // guest-facing message instead of forwarding the host copy.
        notifySlackForHost(
          { ownerId: bookingProperty.owner_user_id, propertyId: bookingProperty.id },
          `⚠️ A guest tried to book ${bookingProperty.name} but was turned away — the monthly booking limit for your plan is reached. Upgrade to accept more bookings.`,
          "error",
        );
        return NextResponse.json(
          { error: "This property can't accept online bookings right now. Please contact the host directly." },
          { status: 429 },
        );
      }
    }

    const result = await submitBooking({
      room_id: parsed.data.room_id,
      check_in: parsed.data.check_in,
      check_out: parsed.data.check_out,
      guest: parsed.data.guest,
      extras: parsed.data.extras,
      total: parsed.data.total,
      payMethod: parsed.data.payMethod,
      // #85 party size — these were validated by Zod but never forwarded,
      // so submitBooking always fell back to `?? 2`: single rooms (max 1)
      // were unbookable, capacity checks ran against the wrong headcount,
      // and extra-adult/child pricing ignored the real party.
      adults: parsed.data.adults,
      children: parsed.data.children,
      children_under_age_count: parsed.data.children_under_age_count,
      group_ref: parsed.data.group_ref,
      expected_arrival_time: parsed.data.expected_arrival_time,
      late_checkin_fee: parsed.data.late_checkin_fee,
      additional_guests: parsed.data.additional_guests,
      terms_accepted: parsed.data.terms_accepted,
      pay_option: parsed.data.pay_option,
      otp_unavailable: parsed.data.otp_unavailable,
      client_locale: parsed.data.locale,
      client_ip: ip === "unknown" ? undefined : ip,
      client_user_agent: request.headers.get("user-agent")?.slice(0, 500),
    });

    auditLog({
      action: "booking.create",
      resourceId: result.bookingRef,
      resourceType: "booking",
      metadata: { room_id: parsed.data.room_id, guest_email: parsed.data.guest?.email },
      ip: request.headers.get("x-forwarded-for")?.split(",")[0],
    });

    const bookingMsg = `New booking: ${parsed.data.guest?.name} — ${parsed.data.check_in} to ${parsed.data.check_out}`;
    if (bookingProperty) {
      // Per-host routing: pilot hosts get the booking ping in their own
      // channel; non-pilot bookings fall back to the default channel.
      notifySlackForHost(
        { ownerId: bookingProperty.owner_user_id, propertyId: bookingProperty.id },
        bookingMsg,
        "booking",
      );
    } else {
      notifySlack(bookingMsg, "booking");
    }

    // E-2: fire the confirmation email immediately (best-effort) without blocking
    // the response. The row is already durably enqueued in submitBooking; if this
    // send fails, can't be scheduled, or the function is frozen, the dispatch cron
    // retries it — so this must never affect the booking response.
    if (result.bookingId) {
      try {
        after(async () => {
          try {
            await dispatchEmailOutbox(createAdminClient(), { bookingId: result.bookingId });
          } catch (e) {
            console.error("[api/bookings] immediate outbox dispatch failed", e);
          }
        });
      } catch {
        // after() unavailable (e.g. outside a request scope) — the cron backstops.
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/bookings POST]", err);
    Sentry.captureException(err, { extra: { context: "api/bookings:POST" } });
    // submitBooking throws structured user-facing Errors (payment-channel
    // gate, capacity overflow, dates-just-booked, etc.). Returning a generic
    // "Internal server error" hid those during the live E2E test on
    // 2026-05-07 — the host saw a 500 with no actionable detail. Pass the
    // message through so the widget can show what actually went wrong.
    const message = err instanceof Error && err.message ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
