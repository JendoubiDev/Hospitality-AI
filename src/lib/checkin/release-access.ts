/**
 * Shared helper for releasing access info to a guest once their booking is
 * ready (all adults verified OR T-24h cron for non-strict properties).
 *
 * Called from two places:
 *   1. POST /api/guest-doc/[token] — immediately after the last adult verifies
 *   2. GET /api/cron/access-info-send — nightly T-24h cron for non-strict props
 *
 * Idempotent: returns early if access_info_sent_at is already set.
 *
 * Per-room override (Issue #215): reads room.access_info first, falls back
 * to property.access_info so multi-room properties can have distinct codes.
 */

import { requiredProviders, type SubmitResult } from "@/lib/checkin/compliance-gate";
import { submitAlloggiatiForBooking } from "@/lib/compliance/alloggiati-api";
import { submitRos1000ForBooking } from "@/lib/compliance/ros1000-api";
import { alertHostComplianceFailure } from "@/lib/checkin/compliance-alert";
import { generateGuideToken } from "@/lib/guide-token";
import { sendNotification } from "@/lib/notifications/send";
import type { NotificationLang, NotificationVariables } from "@/lib/notifications/types";
import type { SupabaseClient } from "@supabase/supabase-js";

const VALID_LANGS = new Set<NotificationLang>(["en", "it", "de", "fr", "pt"]);

function formatDate(dateStr: string, lang: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  const locale: Record<string, string> = {
    en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR", pt: "pt-PT",
  };
  return d.toLocaleDateString(locale[lang] ?? "en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });
}

function daysBetween(from: string, to: string): number {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);
}

export interface ReleaseResult {
  released: boolean;
  reason?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function releaseAccessCodeIfReady(bookingId: string, admin: SupabaseClient<any, any, any>, opts: { bypassCompliance?: boolean } = {}): Promise<ReleaseResult> {
  // Fetch booking with room.access_info (per-room override) + property
  const { data: booking, error } = await admin
    .from("bookings")
    .select(`
      id,
      booking_ref,
      check_in,
      check_out,
      checkin_status,
      access_info_sent_at,
      guests!inner(name, email, language),
      rooms!inner(
        name,
        access_info,
        properties!inner(
          id, name, checkin_type, access_info,
          alloggiati_ws_user, alloggiati_ws_password, alloggiati_ws_key,
          ros1000_ws_user, ros1000_ws_password, ros1000_structure_code
        )
      )
    `)
    .eq("id", bookingId)
    .maybeSingle();

  if (error || !booking) {
    console.error("[releaseAccessCodeIfReady] fetch error:", error);
    return { released: false, reason: "booking_not_found" };
  }

  // Idempotency — already sent
  if (booking.access_info_sent_at) {
    return { released: false, reason: "already_sent" };
  }

  // Unwrap Supabase join arrays
  const guestRaw = booking.guests as unknown;
  const guest = (Array.isArray(guestRaw) ? guestRaw[0] : guestRaw) as {
    name: string; email: string; language: string | null;
  } | null;

  const roomRaw = booking.rooms as unknown;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as {
    name: string;
    access_info: { code?: string; instructions?: string; photos?: string[] } | null;
    properties: unknown;
  } | null;

  const propertyRaw = room?.properties;
  const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) as {
    id: string;
    name: string;
    checkin_type: string | null;
    access_info: { code?: string; instructions?: string; photos?: string[] } | null;
    alloggiati_ws_user: string | null;
    alloggiati_ws_password: string | null;
    alloggiati_ws_key: string | null;
    ros1000_ws_user: string | null;
    ros1000_ws_password: string | null;
    ros1000_structure_code: string | null;
  } | null;

  if (!property || property.checkin_type !== "self") {
    return { released: false, reason: "not_self_checkin" };
  }

  // Per-room override (Issue #215): room code takes priority over property code
  const effectiveAccessInfo = room?.access_info ?? property.access_info;
  if (!effectiveAccessInfo) {
    return { released: false, reason: "no_access_info_configured" };
  }

  if (!guest?.email) {
    return { released: false, reason: "no_guest_email" };
  }

  // ── Compliance gate (#216): register with the authority BEFORE releasing
  // the code. Properties with no provider configured fall through unchanged.
  const providers = requiredProviders(property);
  if (!opts.bypassCompliance && providers.length > 0) {
    const results: Array<{ provider: string; res: SubmitResult }> = [];
    if (providers.includes("alloggiati_web")) {
      // `!` safe: requiredProviders only returns a provider when its creds are all set.
      results.push({
        provider: "alloggiati_web",
        res: await submitAlloggiatiForBooking(bookingId, property.id, property.alloggiati_ws_user!, property.alloggiati_ws_password!, property.alloggiati_ws_key!, admin),
      });
    }
    if (providers.includes("ros1000")) {
      results.push({
        provider: "ros1000",
        res: await submitRos1000ForBooking(bookingId, property.id, property.ros1000_ws_user!, property.ros1000_ws_password!, property.ros1000_structure_code!, admin),
      });
    }
    const failures = results.filter((r) => !r.res.ok);
    if (failures.length > 0) {
      await alertHostComplianceFailure(
        { id: bookingId, ref: booking.booking_ref as string, propertyId: property.id, propertyName: property.name },
        failures.map((f) => ({ provider: f.provider, error: f.res.error, needsManual: f.res.needsManual })),
        admin,
      );
      return { released: false, reason: "compliance_pending" };
    }
  }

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
    // GUIDE_TOKEN_SECRET not set — link degrades gracefully
  }

  const vars: NotificationVariables = {
    guestName: guest.name,
    propertyName: property.name,
    bookingRef: booking.booking_ref as string,
    checkIn: formatDate(checkIn, lang),
    checkOut: formatDate(checkOut, lang),
    nights: daysBetween(checkIn, checkOut),
    accessCode: effectiveAccessInfo.code ?? "",
    accessInstructions: effectiveAccessInfo.instructions ?? "",
    accessPhotos: effectiveAccessInfo.photos ?? [],
    portalLink,
  };

  // Promote to ready + stamp access_info_sent_at atomically
  const { error: updateError } = await admin
    .from("bookings")
    .update({
      checkin_status: "ready",
      access_info_sent_at: new Date().toISOString(),
      compliance_alert_sent_at: null,
    })
    .eq("id", bookingId)
    .is("access_info_sent_at", null); // prevent race condition double-send

  if (updateError) {
    console.error("[releaseAccessCodeIfReady] update error:", updateError);
    return { released: false, reason: "update_failed" };
  }

  try {
    await sendNotification({
      key: "access_info_release",
      lang,
      vars,
      to: guest.email,
      propertyId: property.id,
    });
  } catch (err) {
    // Email failed — stamp is already set so we don't double-send on retry.
    // Log but don't revert the stamp (portal still shows the code).
    console.error("[releaseAccessCodeIfReady] notification send failed:", err);
  }

  return { released: true };
}
