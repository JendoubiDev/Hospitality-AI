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
export async function releaseAccessCodeIfReady(bookingId: string, admin: SupabaseClient<any, any, any>): Promise<ReleaseResult> {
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
          alloggiati_ws_user, alloggiati_ws_password,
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
    access_info: { code?: string; instructions?: string } | null;
    properties: unknown;
  } | null;

  const propertyRaw = room?.properties;
  const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) as {
    id: string;
    name: string;
    checkin_type: string | null;
    access_info: { code?: string; instructions?: string } | null;
    alloggiati_ws_user: string | null;
    alloggiati_ws_password: string | null;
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
    portalLink,
  };

  // Promote to ready + stamp access_info_sent_at atomically
  const { error: updateError } = await admin
    .from("bookings")
    .update({
      checkin_status: "ready",
      access_info_sent_at: new Date().toISOString(),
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

  // Alloggiati Web auto-submission: fire-and-forget if credentials configured
  if (property.alloggiati_ws_user && property.alloggiati_ws_password) {
    submitAlloggiatiAsync(bookingId, property.id, property.alloggiati_ws_user, property.alloggiati_ws_password, admin);
  }

  // ROS 1000 auto-submission (Tuscany): fire-and-forget when all three fields set
  if (property.ros1000_ws_user && property.ros1000_ws_password && property.ros1000_structure_code) {
    submitRos1000Async(
      bookingId, property.id,
      property.ros1000_ws_user, property.ros1000_ws_password, property.ros1000_structure_code,
      admin
    );
  }

  return { released: true };
}

function submitRos1000Async(
  bookingId: string,
  propertyId: string,
  wsUser: string,
  wsPassword: string,
  structureCode: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>
) {
  import("@/lib/compliance/ros1000-api")
    .then(({ submitRos1000ForBooking }) =>
      submitRos1000ForBooking(bookingId, propertyId, wsUser, wsPassword, structureCode, admin)
    )
    .catch((err) =>
      console.error("[releaseAccessCodeIfReady] ROS 1000 auto-submit failed:", err)
    );
}

function submitAlloggiatiAsync(
  bookingId: string,
  propertyId: string,
  wsUser: string,
  wsPassword: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>
) {
  // Dynamic import so the SOAP client is only loaded when credentials exist
  import("@/lib/compliance/alloggiati-api")
    .then(({ submitAlloggiatiForBooking }) =>
      submitAlloggiatiForBooking(bookingId, propertyId, wsUser, wsPassword, admin)
    )
    .catch((err) =>
      console.error("[releaseAccessCodeIfReady] Alloggiati auto-submit failed:", err)
    );
}
