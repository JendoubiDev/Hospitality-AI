import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendNotification } from "@/lib/notifications/send";
import { generateGuideToken } from "@/lib/guide-token";
import type { NotificationLang, NotificationVariables } from "@/lib/notifications/types";
import { z } from "zod";

const patchBodySchema = z.object({
  action: z.enum(["mark_no_show", "mark_done", "send_access_manually"]),
});

/**
 * PATCH /api/checkin/[bookingId]
 *
 * Allowed actions:
 *   mark_no_show        — transitions checkin_status: 'ready' → 'no_show'
 *   mark_done           — transitions checkin_status: any → 'done' (concierge mode)
 *   send_access_manually — immediately sends the access_info_release notification
 *                          and stamps access_info_sent_at (idempotent on the stamp,
 *                          will re-send the email if called again)
 *
 * Only the property owner / active team member may act on their own bookings.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { bookingId } = await params;
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  // Parse and validate request body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { action } = parsed.data;

  // Resolve all properties the user owns or collaborates on. Multi-property
  // safe (was using getPropertyId() singular and 404'ing for bookings on
  // non-active properties).
  const ownedIds = await getOwnedPropertyIds(auth.user.id);
  if (ownedIds.length === 0) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const admin = createAdminClient();

  // Ownership check: verify the booking belongs to ANY of the user's
  // properties, and fetch all fields needed for notification in a single query.
  const { data: booking, error: bookingError } = await admin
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
        properties!inner(id, name, access_info, checkin_type)
      )
    `)
    .eq("id", bookingId)
    .in("rooms.property_id", ownedIds)
    .maybeSingle();

  if (bookingError) {
    console.error("[PATCH /api/checkin/[bookingId]] query error:", bookingError);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const currentStatus = booking.checkin_status as string | null;

  // ---------------------------------------------------------------------------
  // Action: mark_no_show
  // ---------------------------------------------------------------------------
  if (action === "mark_no_show") {
    if (currentStatus !== "ready") {
      return NextResponse.json(
        {
          error: `Cannot mark as no-show: booking is currently '${currentStatus}'. Expected 'ready'.`,
        },
        { status: 409 }
      );
    }

    const { error } = await admin
      .from("bookings")
      .update({ checkin_status: "no_show" })
      .eq("id", bookingId);

    if (error) {
      console.error("[PATCH /api/checkin/[bookingId]] mark_no_show update error:", error);
      return NextResponse.json({ error: "Failed to update booking" }, { status: 500 });
    }

    return NextResponse.json({ success: true, checkin_status: "no_show" });
  }

  // ---------------------------------------------------------------------------
  // Action: mark_done
  // ---------------------------------------------------------------------------
  if (action === "mark_done") {
    const { error } = await admin
      .from("bookings")
      .update({ checkin_status: "done" })
      .eq("id", bookingId);

    if (error) {
      console.error("[PATCH /api/checkin/[bookingId]] mark_done update error:", error);
      return NextResponse.json({ error: "Failed to update booking" }, { status: 500 });
    }

    return NextResponse.json({ success: true, checkin_status: "done" });
  }

  // ---------------------------------------------------------------------------
  // Action: send_access_manually
  // ---------------------------------------------------------------------------
  if (action === "send_access_manually") {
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
      access_info: { code?: string; instructions?: string } | null;
      properties: unknown;
    } | null;

    const propertyRaw = room?.properties;
    const property = (Array.isArray(propertyRaw) ? propertyRaw[0] : propertyRaw) as {
      id: string;
      name: string;
      access_info: { code?: string; instructions?: string } | null;
      checkin_type: string | null;
    } | null;

    if (!guest?.email) {
      return NextResponse.json(
        { error: "Guest has no email address — cannot send notification" },
        { status: 422 }
      );
    }

    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }

    // Per-room override (Issue #215): room code takes priority over property code
    const effectiveAccessInfo = room?.access_info ?? property.access_info;
    if (!effectiveAccessInfo) {
      return NextResponse.json(
        { error: "No access info configured for this room or property" },
        { status: 422 }
      );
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
      accessCode: effectiveAccessInfo.code ?? "",
      accessInstructions: effectiveAccessInfo.instructions ?? "",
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
    } catch (err) {
      console.error(
        `[PATCH /api/checkin/[bookingId]] send_access_manually failed for booking ${booking.booking_ref}:`,
        err
      );
      return NextResponse.json(
        { error: "Failed to send notification" },
        { status: 500 }
      );
    }

    // Stamp sent_at regardless of whether it was previously set
    const { error: updateError } = await admin
      .from("bookings")
      .update({ access_info_sent_at: new Date().toISOString() })
      .eq("id", bookingId);

    if (updateError) {
      // Email went out — log the stamp failure but return success to caller
      console.error(
        `[PATCH /api/checkin/[bookingId]] failed to set access_info_sent_at for booking ${bookingId}:`,
        updateError
      );
    }

    return NextResponse.json({ success: true, access_info_sent_at: new Date().toISOString() });
  }

  // Should be unreachable (zod exhausts the union), but TypeScript needs this
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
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
