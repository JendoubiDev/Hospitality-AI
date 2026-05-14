import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import { sendNotification } from "@/lib/notifications/send";
import { generateGuideToken } from "@/lib/guide-token";
import type { NotificationLang, NotificationVariables } from "@/lib/notifications/types";

/**
 * Daily cron — sends access info (door code + instructions) to guests whose
 * check-in is within the next 24 hours and whose booking is in "ready" status.
 *
 * Only runs for self-check-in properties that have access_info set.
 * Idempotent: skips any booking that already has access_info_sent_at set.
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
      guests!inner(name, email, language),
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
    const guestRaw = booking.guests as unknown;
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
      // Send a reminder email to the booker, then skip code release.
      // Reminder is sent once per cron tick — we throttle by checking
      // the most recent notification_delivery_logs entry below.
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

    // Manifest is complete → promote pending → ready and proceed.
    if (booking.checkin_status === "pending") {
      const { error: promoteError } = await admin
        .from("bookings")
        .update({ checkin_status: "ready" })
        .eq("id", booking.id);
      if (promoteError) {
        console.error(
          `[access-info-send] failed to promote booking ${booking.booking_ref} to ready:`,
          promoteError
        );
        failed++;
        continue;
      }
    }

    // Skip if access_info is not configured — nothing useful to send
    if (!property.access_info) {
      console.warn(
        `[access-info-send] booking ${booking.booking_ref}: property ${property.id} has no access_info — skipping`
      );
      skipped++;
      continue;
    }

    if (!guest?.email) {
      console.warn(
        `[access-info-send] booking ${booking.booking_ref}: guest has no email — skipping`
      );
      skipped++;
      continue;
    }

    const VALID_LANGS = new Set<NotificationLang>(["en", "it", "de", "fr", "pt"]);
    const lang: NotificationLang =
      guest.language && VALID_LANGS.has(guest.language as NotificationLang)
        ? (guest.language as NotificationLang)
        : "en";

    const checkIn = booking.check_in as string;
    const checkOut = booking.check_out as string;

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    let portalLink = `${baseUrl}/stay/${booking.id}`;
    try {
      const token = generateGuideToken(booking.id);
      portalLink = `${baseUrl}/stay/${booking.id}?token=${token}`;
    } catch {
      // GUIDE_TOKEN_SECRET not set — link will require token on arrival
    }

    const vars: NotificationVariables = {
      guestName: guest.name,
      propertyName: property.name,
      bookingRef: booking.booking_ref as string,
      checkIn: formatDate(checkIn, lang),
      checkOut: formatDate(checkOut, lang),
      nights: daysBetween(checkIn, checkOut),
      accessCode: property.access_info.code ?? "",
      accessInstructions: property.access_info.instructions ?? "",
      portalLink,
    };

    try {
      await sendNotification({
        key: "access_info_release",
        lang,
        vars,
        to: guest.email,
        propertyId: property.id,
      });

      // Mark sent — soft-fail on update, email already went out
      const { error: updateError } = await admin
        .from("bookings")
        .update({ access_info_sent_at: new Date().toISOString() })
        .eq("id", booking.id);

      if (updateError) {
        console.error(
          `[access-info-send] failed to set access_info_sent_at for booking ${booking.id}:`,
          updateError
        );
      }

      sent++;
    } catch (err) {
      console.error(
        `[access-info-send] send failed for booking ${booking.booking_ref}:`,
        err
      );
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

/**
 * Manifest completeness gate. Adults need full ID + compliance fields;
 * minors only need name + DOB + nationality (Alloggiati/SIBA spec).
 * The headcount must match adults+children so we don't release the
 * code before every guest is on the manifest.
 */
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

/**
 * Send a manifest_reminder email but skip if we've already sent one to
 * the same recipient in the last 22 hours — the cron runs daily, this
 * dedupe prevents a host who tweaks their cron schedule from spamming
 * the guest. Errors are swallowed: a missing reminder must not block
 * the next booking.
 */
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
