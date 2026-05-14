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
      checkin_status,
      guests!inner(name, email, language),
      rooms!inner(
        name,
        properties!inner(id, name, access_info, checkin_type, manifest_strict)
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
      manifest_strict: boolean | null;
    } | null;

    // Double-check: skip non-self-checkin or missing property data
    if (!property || property.checkin_type !== "self") {
      skipped++;
      continue;
    }

    // Pending bookings: auto-promote to ready only when manifest_strict=false.
    // When manifest_strict=true, the host must manually approve after reviewing
    // the full guest manifest before access info is released.
    if (booking.checkin_status === "pending") {
      if (property.manifest_strict) {
        skipped++;
        continue;
      }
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
