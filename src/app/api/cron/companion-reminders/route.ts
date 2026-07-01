import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendCompanionReminder } from "@/lib/email/companion-reminder";
import { sendBookerCompanionMissing } from "@/lib/email/booker-companion-missing";
import { deriveGuestState, isGuestDone } from "@/lib/booking-guests/state";
import { requireCronAuth } from "@/lib/cron-auth";

/**
 * Multi-guest check-in cron — companion nudges + booker exception email.
 *
 * Runs daily at 08:00 UTC and walks every booking whose check_in is
 * within the next 0-3 days. For each booking it:
 *
 *   1. Sends a per-guest reminder (T-3 / T-1 / T-0) to incomplete
 *      adult companions who have an email + token. Each tier is gated
 *      by reminder_<tier>_sent_at so cron reruns or off-by-one days
 *      don't double-send.
 *
 *   2. At T-1 only — if any adult companion on the booking is still
 *      incomplete, fires one exception email to the booker pointing at
 *      the stay-portal /guests page. Debounced by writing
 *      booker_notified_at on the booker's own booking_guests row.
 *
 * We never email:
 *   - Minors (their data is filled by the booker; no upload link).
 *   - Guests without an email or token (data integrity).
 *   - Guests already in a *_done state (deriveGuestState → isGuestDone).
 *
 * Companion exists in addition to /api/cron/guest-doc-reminders because
 * the latter never escalates to the booker — the booker exception path
 * is the new piece introduced by the multi-guest check-in redesign
 * (spec docs/superpowers/specs/2026-06-02-multi-guest-checkin-design.md).
 */

type BookingRow = {
  id: string;
  check_in: string;
  guest_id: string | null;
  rooms: {
    property_id: string;
    properties: { name: string } | { name: string }[] | null;
  } | { property_id: string; properties: { name: string } | { name: string }[] | null }[] | null;
  guests: { email: string | null; name: string | null; language: string | null } | { email: string | null; name: string | null; language: string | null }[] | null;
};

type GuestRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  is_minor: boolean;
  doc_upload_token: string | null;
  link_opened_at: string | null;
  document_id: string | null;
  submitted_by: string | null;
  reminder_t3_sent_at: string | null;
  reminder_t1_sent_at: string | null;
  reminder_d0_sent_at: string | null;
  booker_notified_at: string | null;
  /** Companion's own language (#387); null → fall back to booker's. */
  language: string | null;
};

function daysBetween(a: Date, b: Date): number {
  // We normalise to UTC midnight before computing so DST / local clock
  // drift can't push a T-1 booking into the T-0 or T-2 bucket.
  const aMid = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
  const bMid = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return Math.round((bMid - aMid) / (1000 * 60 * 60 * 24));
}

function pickOne<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const admin = createAdminClient();
  const now = new Date();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";

  // Window: today through T+3 (inclusive). check_in is a DATE column,
  // so YYYY-MM-DD slicing on UTC is the correct comparison space.
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 3);

  const { data: bookings } = await admin
    .from("bookings")
    .select(
      "id, check_in, guest_id, rooms!inner(property_id, properties!inner(name)), guests!bookings_guest_id_fkey(email, name, language)",
    )
    .gte("check_in", start.toISOString().slice(0, 10))
    .lte("check_in", end.toISOString().slice(0, 10))
    .order("check_in", { ascending: true });

  // Batch-fetch all booking_guests for the window in one query — avoids N+1.
  const relevantBookingIds = (bookings ?? [])
    .filter((b) => {
      const d = daysBetween(now, new Date(`${b.check_in}T00:00:00Z`));
      return d === 0 || d === 1 || d === 3;
    })
    .map((b) => b.id);

  const { data: allGuestRows } = relevantBookingIds.length
    ? await admin
        .from("booking_guests")
        .select(
          "id, booking_id, full_name, email, is_minor, doc_upload_token, link_opened_at, document_id, submitted_by, reminder_t3_sent_at, reminder_t1_sent_at, reminder_d0_sent_at, booker_notified_at, language",
        )
        .in("booking_id", relevantBookingIds)
    : { data: [] };

  const guestsByBooking = new Map<string, (GuestRow & { booking_id: string })[]>();
  for (const row of (allGuestRows ?? []) as unknown as (GuestRow & { booking_id: string })[]) {
    const bucket = guestsByBooking.get(row.booking_id) ?? [];
    bucket.push(row);
    guestsByBooking.set(row.booking_id, bucket);
  }

  let processed = 0;
  let sentToGuests = 0;
  let sentToBookers = 0;

  for (const raw of (bookings ?? []) as unknown as BookingRow[]) {
    processed++;
    const checkIn = new Date(`${raw.check_in}T00:00:00Z`);
    const days = daysBetween(now, checkIn);
    if (days < 0 || days > 3) continue;
    if (days !== 0 && days !== 1 && days !== 3) continue;

    const guestRows = guestsByBooking.get(raw.id) ?? [];

    const room = pickOne(raw.rooms);
    const property = pickOne(room?.properties ?? null);
    const propertyName = property?.name ?? "your stay";

    let bookingHasIncompleteAdult = false;

    for (const row of guestRows) {
      const state = deriveGuestState({
        doc_upload_token: row.doc_upload_token,
        link_opened_at: row.link_opened_at,
        document_id: row.document_id,
        submitted_by: row.submitted_by,
        is_minor: row.is_minor,
      });
      if (isGuestDone(state)) continue;
      if (row.is_minor) continue;

      bookingHasIncompleteAdult = true;

      const email = row.email;
      const token = row.doc_upload_token;
      // Skip rows without an addressable email or upload link — they're
      // either the booker themselves (booker reminder path below) or
      // data-integrity edge cases we'd rather no-op on.
      if (!email || !token) continue;

      const uploadUrl = `${baseUrl}/guest-doc/${encodeURIComponent(token)}`;
      const guestName = row.full_name ?? "ospite";

      const tierColumn =
        days === 3
          ? "reminder_t3_sent_at"
          : days === 1
            ? "reminder_t1_sent_at"
            : "reminder_d0_sent_at";

      if (row[tierColumn]) continue;

      // Companion language: prefer the companion's own (#387); fall back to the
      // booker's language from the bookings.guests join (same booking → same
      // likely locale).
      const bookerContactForLang = pickOne(raw.guests);
      const companionLanguage = row.language ?? bookerContactForLang?.language ?? null;

      try {
        await sendCompanionReminder({
          to: email,
          uploadUrl,
          propertyName,
          checkInDate: raw.check_in,
          guestName,
          daysToCheckIn: days,
          language: companionLanguage,
        });
        await admin
          .from("booking_guests")
          .update({ [tierColumn]: now.toISOString() })
          .eq("id", row.id);
        sentToGuests++;
      } catch (err) {
        console.error(`[companion-reminders] guest send failed (booking=${raw.id} row=${row.id})`, err);
      }
    }

    // Booker exception path — T-1 only. Pick the booker's own
    // booking_guests row to host the debounce flag. The booker row is
    // typically the one with no doc_upload_token (they upload via the
    // main wizard, not the per-guest link) OR explicitly the row whose
    // email matches bookings.guests.email. We prefer the latter when
    // available, falling back to the no-token heuristic.
    if (days === 1 && bookingHasIncompleteAdult) {
      const bookerContact = pickOne(raw.guests);
      const bookerEmail = bookerContact?.email ?? null;
      const bookerName = bookerContact?.name ?? "guest";
      const bookerLanguage = bookerContact?.language ?? null;

      const bookerRow =
        guestRows.find((r) => !r.is_minor && bookerEmail && r.email === bookerEmail) ??
        guestRows.find((r) => !r.is_minor && !r.doc_upload_token) ??
        null;

      if (bookerEmail && bookerRow && !bookerRow.booker_notified_at) {
        const missing = guestRows.filter((r) => {
          if (r.is_minor) return false;
          const s = deriveGuestState({
            doc_upload_token: r.doc_upload_token,
            link_opened_at: r.link_opened_at,
            document_id: r.document_id,
            submitted_by: r.submitted_by,
            is_minor: r.is_minor,
          });
          return !isGuestDone(s);
        }).length;

        try {
          await sendBookerCompanionMissing({
            to: bookerEmail,
            bookerName,
            propertyName,
            checkInDate: raw.check_in,
            missingCount: missing,
            dashboardUrl: `${baseUrl}/stay/${raw.id}/guests`,
            language: bookerLanguage,
          });
          await admin
            .from("booking_guests")
            .update({ booker_notified_at: now.toISOString() })
            .eq("id", bookerRow.id);
          sentToBookers++;
        } catch (err) {
          console.error(`[companion-reminders] booker send failed (booking=${raw.id})`, err);
        }
      }
    }
  }

  return NextResponse.json({ processed, sentToGuests, sentToBookers });
}
