import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateBookingGuestToken } from "@/lib/booking-guests/token";
import { rateLimit } from "@/lib/rate-limit";
import { verifyDocument } from "@/lib/ai/verify-document";
import { releaseAccessCodeIfReady } from "@/lib/checkin/release-access";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

/**
 * GET /api/guest-doc/[token]
 * Returns minimal info for the self-service upload page — guest's name,
 * property name, current verification status. The token authenticates;
 * we DO NOT return the booker's email or other guests' data.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  // 30 reads/min/IP — generous for a guest who navigates back-and-forth,
  // restrictive enough to block enumeration on leaked-token guesses.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`guest-doc-read:${ip}`, 30, 60_000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const admin = createAdminClient();
  // check_in / check_out are intentionally excluded — the upload page
  // never renders them and including booking dates in a token-gated
  // response is unnecessary PII exposure on token intercept.
  const { data: guest } = await admin
    .from("booking_guests")
    .select(
      "id, full_name, ai_verification_status, document_id, doc_upload_token_expires_at, bookings(rooms(properties(name)))",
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

  // Supabase nested-select shapes vary depending on FK direction.
  type RoomShape = { properties?: { name?: string } | { name?: string }[] };
  type BookingShape = { rooms?: RoomShape | RoomShape[] };
  const bookingsField = guest.bookings as unknown;
  const booking = (Array.isArray(bookingsField)
    ? bookingsField[0]
    : bookingsField) as BookingShape | null;
  const room = Array.isArray(booking?.rooms) ? booking?.rooms[0] : booking?.rooms;
  const property = Array.isArray(room?.properties) ? room?.properties[0] : room?.properties;

  return NextResponse.json({
    guestName: guest.full_name,
    propertyName: property?.name ?? "Property",
    status: guest.ai_verification_status,
    alreadyUploaded: Boolean(guest.document_id),
  });
}

/**
 * POST /api/guest-doc/[token]
 * Accepts a single document image (front), runs AI verification, stores
 * the file in the private `documents` bucket, and updates booking_guests
 * with the verification result. Body: multipart/form-data with `file`
 * (image), optional `back` (image), and `consent` ("true").
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  // 5 uploads/hour/IP — enough for a guest who needs to retry on a bad
  // photo, low enough to make brute-forcing a leaked token impractical.
  const rl = await rateLimit(`guest-doc-upload:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many uploads" }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: guest } = await admin
    .from("booking_guests")
    .select("id, full_name, email, doc_upload_token_expires_at, booking_id, document_id, ai_verification_status")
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

  // Single-use protection: block re-upload once the document is verified
  // or manually accepted by the host. Re-upload IS allowed when status
  // is "rejected" (bad photo) or "manual_review" (low-confidence AI).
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

  const form = await request.formData();
  const file = form.get("file") as File | null;
  const back = form.get("back") as File | null;
  const consent = form.get("consent") === "true";

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (!consent) {
    return NextResponse.json({ error: "Consent required" }, { status: 400 });
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json({ error: "Only JPEG, PNG, WebP, HEIC images" }, { status: 415 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "File must be under 5 MB" }, { status: 413 });
  }

  // Read into buffer once — reused for storage upload and AI verify.
  const frontBuf = Buffer.from(await file.arrayBuffer());
  const frontBase64 = `data:${file.type};base64,${frontBuf.toString("base64")}`;
  let backBase64: string | null = null;
  let backBuf: Buffer | null = null;
  if (back && ALLOWED_MIME.has(back.type) && back.size <= MAX_FILE_SIZE) {
    backBuf = Buffer.from(await back.arrayBuffer());
    backBase64 = `data:${back.type};base64,${backBuf.toString("base64")}`;
  }

  // Storage path: `booking-guests/<guestId>/front.<ext>`. Guest id in
  // the path is fine because the file isn't enumerable — bucket is
  // private and we surface signed URLs only when the host views.
  // Extension is derived from a static map, not from the client-supplied
  // MIME string, to prevent path traversal via crafted Content-Type.
  const ext = MIME_TO_EXT[file.type] ?? "jpg";
  const frontPath = `booking-guests/${guest.id}/front.${ext}`;
  const { error: uploadErr } = await admin.storage
    .from("documents")
    .upload(frontPath, frontBuf, { contentType: file.type, upsert: true });
  if (uploadErr) {
    console.error("[guest-doc upload]", uploadErr);
    return NextResponse.json({ error: "Storage upload failed" }, { status: 500 });
  }

  // Run AI verification. Soft-fail: if the AI provider has an outage
  // we still save the document and put the guest into manual_review so
  // the host can vet it by hand.
  let aiStatus: "verified" | "rejected" | "manual_review" = "manual_review";
  try {
    const result = await verifyDocument(
      frontBase64,
      backBase64,
      guest.full_name as string,
    );
    if (result.requiresManualReview || result.confidence === "low") {
      aiStatus = "manual_review";
    } else if (result.valid) {
      aiStatus = "verified";
    } else {
      aiStatus = "rejected";
    }
  } catch (err) {
    console.error("[guest-doc AI verify failed]", err);
    aiStatus = "manual_review";
  }

  // Upload the back image to storage first if present, so we have its
  // path before inserting the guest_documents row. Backs are optional.
  let backPath: string | null = null;
  if (back && backBuf) {
    backPath = `booking-guests/${guest.id}/back.${MIME_TO_EXT[back.type] ?? "jpg"}`;
    await admin.storage.from("documents").upload(
      backPath,
      backBuf,
      { contentType: back.type, upsert: true },
    );
  }

  // Upsert this guest into the CRM `guests` table (Q2 decision: when
  // an adult uploads, we unify them into the host's CRM so future
  // bookings can recognize them). Lookup by email; create when missing.
  // Returns the guests.id we'll attach to guest_documents.
  let crmGuestId: string | null = null;
  if (guest.email) {
    const { data: existingCrm } = await admin
      .from("guests")
      .select("id")
      .eq("email", guest.email)
      .maybeSingle();
    if (existingCrm?.id) {
      crmGuestId = existingCrm.id as string;
    } else {
      const { data: newCrm } = await admin
        .from("guests")
        .insert({
          name: guest.full_name,
          email: guest.email,
        })
        .select("id")
        .maybeSingle();
      crmGuestId = (newCrm?.id as string) ?? null;
    }
  }

  // guest_documents requires booking_id and guest_id NOT NULL. We
  // satisfy with the linked booking + the freshly-upserted CRM guest.
  // If for some reason crmGuestId resolution failed (e.g. no email on
  // the booking_guest row), fall back to the booker's CRM id so the
  // insert still succeeds and the host can manually fix the linkage.
  let guestIdForDoc = crmGuestId;
  if (!guestIdForDoc) {
    const { data: bookingRow } = await admin
      .from("bookings")
      .select("guest_id")
      .eq("id", guest.booking_id)
      .maybeSingle();
    guestIdForDoc = (bookingRow?.guest_id as string) ?? null;
  }
  if (!guestIdForDoc) {
    console.error("[guest-doc] Could not resolve guest_id for documents row");
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  // Persist guest_documents — same shape the host dashboard already
  // reads for the booker's doc. The booking_guests row is then linked
  // via document_id so multi-guest support works without dashboard
  // changes for v1.
  const { data: doc } = await admin
    .from("guest_documents")
    .insert({
      booking_id: guest.booking_id,
      guest_id: guestIdForDoc,
      front_photo: frontPath,
      back_photo: backPath,
      verified_at: aiStatus === "verified" ? new Date().toISOString() : null,
    })
    .select("id")
    .maybeSingle();

  await admin
    .from("booking_guests")
    .update({
      document_id: doc?.id ?? null,
      ai_verification_status: aiStatus,
      consent_given_at: new Date().toISOString(),
    })
    .eq("id", guest.id);

  // When the last adult completes verification, immediately release the access
  // code to the stay portal — no need to wait for the T-24h cron.
  // manual_review means the host still needs to decide; don't release yet.
  if (aiStatus === "verified") {
    const { count: remaining } = await admin
      .from("booking_guests")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", guest.booking_id)
      .eq("is_minor", false)
      .is("document_id", null)
      .neq("id", guest.id); // exclude current row — we just set its document_id

    if (remaining === 0) {
      // All adults verified — fire-and-forget; access code goes live in portal
      releaseAccessCodeIfReady(guest.booking_id, admin).catch((err) =>
        console.error("[guest-doc POST] releaseAccessCodeIfReady failed:", err)
      );
    }
  }

  return NextResponse.json({ status: aiStatus });
}
