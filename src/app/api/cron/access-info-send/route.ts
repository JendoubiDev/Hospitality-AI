import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import { releaseAccessCodeIfReady } from "@/lib/checkin/release-access";
import { sendNotification } from "@/lib/notifications/send";
import type { NotificationLang, NotificationVariables } from "@/lib/notifications/types";
import { generateGuideToken } from "@/lib/guide-token";

/**
 * Daily cron — releases access info to guests whose check-in is within the
 * next 24 hours.
 *
 * Delegates all send logic (room/property fallback, HMAC token, notification,
 * Alloggiati auto-submit) to the shared releaseAccessCodeIfReady helper so
 * the same logic runs whether triggered by the cron or by guest doc upload.
 *
 * manifest_strict=true: cron skips pending bookings — host must manually
 * approve via TodayArrivalsWidget after reviewing the guest manifest.
 *
 * Idempotent: releaseAccessCodeIfReady returns early if access_info_sent_at
 * is already set.
 *
 * Schedule in vercel.json: `0 9 * * *` (09:00 UTC daily).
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

  // Fetch bookings due for access-info release.
  // Includes manifest_strict so we can skip strict-pending bookings here
  // rather than inside the helper (which doesn't gate on manifest_strict).
  const { data: due, error: queryError } = await admin
    .from("bookings")
    .select(`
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
      booking_guests(
        id, first_name, last_name, sex, birth_date, nationality,
        birth_place_country, residence_country,
        doc_type, doc_number, doc_issuing_country,
        is_minor
      )
    `)
    .in("checkin_status", ["pending", "ready"])
    .is("access_info_sent_at", null)
    .gte("check_in", todayStr)
    .lte("check_in", tomorrowStr);

  if (queryError) {
    console.error("[access-info-send] query error:", queryError);
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const booking of due ?? []) {
    // Unwrap Supabase join arrays
    const guestRaw = booking.booking_guests as unknown;
    const guest = (Array.isArray(guestRaw) ? guestRaw[0] : guestRaw) as {
      name: string;
      email: string;
      language: string | null;
    } | null;

    const roomRaw = booking.rooms as unknown;
    const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as {
      name: string;
      properties: unknown;
    } | null;

    const propertyRaw = room?.properties;
    const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) as {
      id: string;
      name: string;
      access_info: { code?: string; instructions?: string } | null;
      checkin_type: string | null;
    } | null;

    // Double-check: skip non-self-checkin or missing property data
    if (!property || property.checkin_type !== "self") {
      skipped++;
      continue;
    }

    // Manifest completeness gate (replaces the old manifest_strict toggle).
    // TULPS Art. 109 and similar regional regs require host-to-police
    // registration BEFORE the guest gets keys. Until the manifest is
    // complete we don't release the access code; we send a reminder
    // pointing the guest to the portal so they can finish check-in.
    const bookingGuests = (booking.booking_guests ?? []) as Array<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      sex: string | null;
      birth_date: string | null;
      nationality: string | null;
      birth_place_country: string | null;
      residence_country: string | null;
      doc_type: string | null;
      doc_number: string | null;
      doc_issuing_country: string | null;
      is_minor: boolean | null;
    }>;
    const expectedHeadcount = (booking.adults as number) + (booking.children as number ?? 0);
    const manifestComplete = isManifestComplete(bookingGuests, expectedHeadcount);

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
      skipped++;
      continue;
    }

    try {
      const result = await releaseAccessCodeIfReady(booking.id, admin);
      if (result.released) {
        sent++;
      } else {
        // Reasons like "no_access_info_configured" or "not_self_checkin" are
        // expected for some bookings — count as skipped, not failed.
        skipped++;
        if (result.reason && !["already_sent", "not_self_checkin", "no_access_info_configured"].includes(result.reason)) {
          console.warn(`[access-info-send] booking ${booking.booking_ref}: skipped (${result.reason})`);
        }
      }
    } catch (err) {
      console.error(`[access-info-send] booking ${(booking as { booking_ref?: string }).booking_ref}: unexpected error:`, err);
      failed++;
    }
  }

  return NextResponse.json({ sent, skipped, failed });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(dateStr: string, lang: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  const locale: Record<string, string> = {
    en: "en-GB",
    it: "it-IT",
    de: "de-DE",
    fr: "fr-FR",
    pt: "pt-PT",
  };
  return d.toLocaleDateString(locale[lang] ?? "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (new Date(to).getTime() - new Date(from).getTime()) / 86_400_000
  );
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

function isManifestComplete(
  rows: Array<{
    first_name: string | null;
    last_name: string | null;
    sex: string | null;
    birth_date: string | null;
    nationality: string | null;
    birth_place_country: string | null;
    residence_country: string | null;
    doc_type: string | null;
    doc_number: string | null;
    doc_issuing_country: string | null;
    is_minor: boolean | null;
  }>,
  expectedHeadcount: number,
): boolean {
  if (rows.length < expectedHeadcount) return false;
  for (const r of rows) {
    if (!r.first_name || !r.last_name || !r.birth_date || !r.nationality) return false;
    if (r.is_minor) continue;
    if (!r.sex || !r.birth_place_country || !r.residence_country) return false;
    if (!r.doc_type || !r.doc_number || !r.doc_issuing_country) return false;
  }
  return true;
}

async function maybeSendManifestReminder(
  admin: ReturnType<typeof createAdminClient>,
  args: {
    bookingId: string;
    bookingRef: string;
    to: string;
    lang: NotificationLang;
    vars: NotificationVariables;
    propertyId: string;
  },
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
    await sendNotification({
      key: "manifest_reminder",
      lang: args.lang,
      vars: args.vars,
      to: args.to,
      propertyId: args.propertyId,
    });
  } catch (err) {
    console.error(
      `[access-info-send] manifest reminder failed for ${args.bookingRef}:`,
      err,
    );
  }
}
