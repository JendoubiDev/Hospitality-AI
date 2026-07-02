import type { SupabaseClient } from "@supabase/supabase-js";
import { releaseAccessCodeIfReady } from "@/lib/checkin/release-access";
import { sendNotification } from "@/lib/notifications/send";
import type { NotificationLang, NotificationVariables } from "@/lib/notifications/types";
import { generateGuideToken } from "@/lib/guide-token";
import { isBookingFullyReady } from "@/lib/booking-guests/state";

/**
 * E-1 (audit): per-booking access-info-release logic, extracted from the
 * access-info-send cron so the cron (now an enqueuer) and the QStash worker run
 * IDENTICAL logic. Idempotent — releaseAccessCodeIfReady returns early once
 * access_info_sent_at is stamped, and maybeSendManifestReminder has a 22h dedup —
 * so a retried/duplicated delivery is safe.
 */

// The booking select needed to process one booking. `guests!bookings_guest_id_fkey`
// is the BOOKER (contact for the manifest reminder); booking_guests are the
// per-person manifest rows.
export const ACCESS_INFO_SELECT = `
      id,
      booking_ref,
      check_in,
      check_out,
      adults,
      children,
      checkin_status,
      rooms!inner(
        name,
        properties!inner(id, name, access_info, checkin_type)
      ),
      guests!bookings_guest_id_fkey(name, email, language),
      booking_guests(
        id, first_name, last_name, sex, birth_date, nationality,
        birth_place_country, residence_country,
        doc_type, doc_number, doc_issuing_country,
        is_minor
      )
    `;

function formatDate(dateStr: string, lang: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  const locale: Record<string, string> = { en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR", pt: "pt-PT" };
  return d.toLocaleDateString(locale[lang] ?? "en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function daysBetween(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);
}

function pickLang(raw: string | null | undefined): NotificationLang {
  const VALID = new Set<NotificationLang>(["en", "it", "de", "fr", "pt"]);
  return raw && VALID.has(raw as NotificationLang) ? (raw as NotificationLang) : "en";
}

function buildPortalLink(bookingId: string): string {
  const base = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/stay/${bookingId}`;
  try {
    return `${base}?token=${generateGuideToken(bookingId)}`;
  } catch {
    return base;
  }
}

async function maybeSendManifestReminder(
  admin: SupabaseClient,
  args: { bookingId: string; bookingRef: string; to: string; lang: NotificationLang; vars: NotificationVariables; propertyId: string },
): Promise<void> {
  try {
    const since = new Date(Date.now() - 22 * 60 * 60 * 1000).toISOString();
    const { data: recent } = await admin
      .from("notification_delivery_logs")
      .select("id")
      .eq("recipient", args.to)
      .eq("category", "manifest_reminder")
      .gte("created_at", since)
      .limit(1)
      .maybeSingle();
    if (recent) return;
    await sendNotification({ key: "manifest_reminder", lang: args.lang, vars: args.vars, to: args.to, propertyId: args.propertyId });
  } catch (err) {
    console.error(`[access-info-send] manifest reminder failed for ${args.bookingRef}:`, err);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AccessInfoBooking = any;

/** Process one due booking: gate on self-checkin + manifest completeness, then
 * release the access code (or send the completion reminder). */
export async function processAccessInfoBooking(
  admin: SupabaseClient,
  booking: AccessInfoBooking,
): Promise<{ status: "sent" | "skipped" | "failed"; reason?: string }> {
  const guestRaw = booking.guests as unknown;
  const guest = (Array.isArray(guestRaw) ? guestRaw[0] : guestRaw) as {
    name: string;
    email: string;
    language: string | null;
  } | null;

  const roomRaw = booking.rooms as unknown;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as { name: string; properties: unknown } | null;

  const propertyRaw = room?.properties;
  const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) as {
    id: string;
    name: string;
    access_info: { code?: string; instructions?: string } | null;
    checkin_type: string | null;
  } | null;

  // Skip non-self-checkin or missing property data.
  if (!property || property.checkin_type !== "self") {
    return { status: "skipped", reason: "not_self_checkin" };
  }

  // Manifest completeness gate (TULPS art.109): no keys until every guest row is
  // terminal. If incomplete, nudge the guest to finish check-in.
  const manifestComplete = await isBookingFullyReady(admin, booking.id as string);
  if (!manifestComplete) {
    if (guest?.email) {
      await maybeSendManifestReminder(admin, {
        bookingId: booking.id as string,
        bookingRef: booking.booking_ref as string,
        to: guest.email,
        lang: pickLang(guest.language),
        vars: {
          guestName: guest.name,
          propertyName: property.name,
          bookingRef: booking.booking_ref as string,
          checkIn: formatDate(booking.check_in as string, pickLang(guest.language)),
          checkOut: formatDate(booking.check_out as string, pickLang(guest.language)),
          nights: daysBetween(booking.check_in as string, booking.check_out as string),
          portalLink: buildPortalLink(booking.id as string),
        },
        propertyId: property.id,
      });
    }
    return { status: "skipped", reason: "manifest_incomplete" };
  }

  try {
    const result = await releaseAccessCodeIfReady(booking.id, admin);
    if (result.released) {
      return { status: "sent" };
    }
    if (result.reason && !["already_sent", "not_self_checkin", "no_access_info_configured"].includes(result.reason)) {
      console.warn(`[access-info-send] booking ${booking.booking_ref}: skipped (${result.reason})`);
    }
    return { status: "skipped", reason: result.reason };
  } catch (err) {
    console.error(`[access-info-send] booking ${booking.booking_ref}: unexpected error:`, err);
    return { status: "failed" };
  }
}
