import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateBookingGuestToken } from "@/lib/booking-guests/token";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";
import { releaseAccessCodeIfReady } from "@/lib/checkin/release-access";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

/**
 * GET /api/guest-doc/[token]
 * Returns minimal guest + property info for the self-service upload page.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!isE2ERateLimitBypass()) {
    const rl = await rateLimit(`guest-doc-read:${ip}`, 30, 60_000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }

  const admin = createAdminClient();
  const { data: guest } = await admin
    .from("booking_guests")
    .select(`
      id, full_name, ai_verification_status, document_id,
      doc_upload_token_expires_at, is_minor, created_at,
      bookings!inner(
        id, check_in, check_out, adults, children,
        rooms!inner(properties!inner(name))
      )
    `)
    .eq("doc_upload_token", token)
    .maybeSingle();

  if (!guest || !validateBookingGuestToken(guest.id as string, token)) {
    return NextResponse.json({ error: "Invalid or expired link" }, { status: 401 });
  }

  if (
    guest.doc_upload_token_expires_at &&
    new Date(guest.doc_upload_token_expires_at as string) < new Date()
  ) {
    return NextResponse.json({ error: "Link has expired" }, { status: 410 });
  }

  // Stamp link_opened_at on first successful load. Idempotent — the `.is(null)`
  // guard means subsequent GETs are a no-op. Drives the "opened but not done"
  // badge in the booker dashboard via deriveGuestState().
  await admin
    .from("booking_guests")
    .update({ link_opened_at: new Date().toISOString() })
    .eq("id", guest.id as string)
    .is("link_opened_at", null);

  type RoomShape = { properties?: { name?: string } | { name?: string }[] };
  type BookingShape = {
    id?: string;
    check_in?: string;
    check_out?: string;
    adults?: number;
    children?: number;
    rooms?: RoomShape | RoomShape[];
  };
  const bookingsField = guest.bookings as unknown;
  const booking = (Array.isArray(bookingsField)
    ? bookingsField[0]
    : bookingsField) as BookingShape | null;
  const room = Array.isArray(booking?.rooms) ? booking?.rooms[0] : booking?.rooms;
  const property = Array.isArray(room?.properties) ? room?.properties[0] : room?.properties;

  const bookingObj = booking as {
    id?: string;
    check_in?: string;
    check_out?: string;
    adults?: number;
    children?: number;
  } | null;

  // Position among siblings — companion guests order matches created_at.
  // The booker is implicit "guest 1" (no doc_upload_token), so companions
  // start at 2. Minors get their own enumeration.
  let position = 0;
  let total = 0;
  if (bookingObj?.id) {
    const { data: siblings } = await admin
      .from("booking_guests")
      .select("id, is_minor, doc_upload_token, created_at")
      .eq("booking_id", bookingObj.id)
      .order("created_at", { ascending: true });
    const list = (siblings ?? []) as Array<{
      id: string;
      is_minor: boolean;
      doc_upload_token: string | null;
    }>;
    // Booker (no token) is always position 1. Companions come after in
    // created_at order, with the current guest's position derived from
    // their index in the same-class slice.
    const sameClass = list.filter(
      (g) => g.is_minor === !!(guest.is_minor) && !!g.doc_upload_token,
    );
    const idx = sameClass.findIndex((g) => g.id === guest.id);
    if (idx >= 0) position = idx + 2; // +1 booker, +1 for 1-based
    total = (bookingObj.adults ?? 1) + (bookingObj.children ?? 0);
  }

  return NextResponse.json({
    guestName: guest.full_name,
    propertyName: property?.name ?? "Property",
    status: guest.ai_verification_status,
    alreadyUploaded: Boolean(guest.document_id),
    checkIn: bookingObj?.check_in ?? null,
    checkOut: bookingObj?.check_out ?? null,
    isMinor: !!(guest.is_minor),
    guestPosition: position,
    totalGuests: total,
  });
}

/**
 * POST /api/guest-doc/[token]/confirm (called as plain POST to this route)
 *
 * Final confirmation step. Called after /extract has run and the guest
 * has reviewed their extracted fields. Accepts JSON body:
 *   { consent: true, documentId: string }
 * Sets consent_given_at, finalises ai_verification_status from the already-
 * stored face/liveness verdict, and triggers access-code release.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!isE2ERateLimitBypass()) {
    const rl = await rateLimit(`guest-doc-upload:${ip}`, 10, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }

  const admin = createAdminClient();
  const { data: guest } = await admin
    .from("booking_guests")
    .select(
      "id, full_name, email, doc_upload_token_expires_at, booking_id, document_id, ai_verification_status, face_verified",
    )
    .eq("doc_upload_token", token)
    .maybeSingle();

  if (!guest || !validateBookingGuestToken(guest.id as string, token)) {
    return NextResponse.json({ error: "Invalid or expired link" }, { status: 401 });
  }

  if (
    guest.doc_upload_token_expires_at &&
    new Date(guest.doc_upload_token_expires_at as string) < new Date()
  ) {
    return NextResponse.json({ error: "Link has expired" }, { status: 410 });
  }

  if (
    guest.document_id &&
    (guest.ai_verification_status === "verified" ||
      guest.ai_verification_status === "manual_uploaded")
  ) {
    return NextResponse.json(
      { error: "Document already verified — contact your host if you need to resubmit" },
      { status: 409 },
    );
  }

  const body = await request.json() as { consent?: boolean; locale?: string };
  if (!body.consent) {
    return NextResponse.json({ error: "Consent required" }, { status: 400 });
  }
  // Capture the companion's own UI language (from the mini-wizard) so their
  // transactional emails render in it — otherwise they inherit the booker's
  // (#387). Only accept the 4 supported locales; ignore anything else.
  const companionLanguage =
    body.locale === "it" || body.locale === "de" || body.locale === "fr" || body.locale === "en"
      ? body.locale
      : null;
  // Gate on the server-stored document_id written by /extract — never trust
  // a client-supplied documentId (token + arbitrary UUID → access code release).
  if (!guest.document_id) {
    return NextResponse.json({ error: "No document uploaded yet" }, { status: 400 });
  }

  // Derive final status from already-stored face_verified verdict.
  // face_verified = true  → verified
  // face_verified = false → manual_review (host decides)
  // face_verified = null  → no selfie was provided → manual_review
  const aiStatus: "verified" | "manual_review" =
    guest.face_verified === true ? "verified" : "manual_review";

  await admin
    .from("booking_guests")
    .update({
      consent_given_at: new Date().toISOString(),
      ai_verification_status: aiStatus,
      // Source-of-truth for the new dashboard state machine: this row was
      // completed by the companion themselves via the mini-wizard (vs
      // 'booker' / 'booker_minor' on the Compila io path).
      submitted_by: "self",
      ...(companionLanguage ? { language: companionLanguage } : {}),
    })
    .eq("id", guest.id);

  if (aiStatus === "verified") {
    const { count: remaining } = await admin
      .from("booking_guests")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", guest.booking_id)
      .eq("is_minor", false)
      .is("document_id", null)
      .neq("id", guest.id);

    if (remaining === 0) {
      releaseAccessCodeIfReady(guest.booking_id as string, admin).catch((err) =>
        console.error("[guest-doc POST] releaseAccessCodeIfReady failed:", err),
      );
    }
  }

  return NextResponse.json({ status: aiStatus });
}
