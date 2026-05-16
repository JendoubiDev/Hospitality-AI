import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { extractDocumentFields } from "@/lib/ai/extract-document-fields";
import { compareFaceWithDocument } from "@/lib/ai/face-match";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

/**
 * POST /api/stay/[bookingId]/extract-doc?token=<HMAC>
 *
 * Accepts a document photo, runs Claude Vision to extract compliance fields,
 * stores the photo in Supabase Storage, and returns the structured fields
 * so the wizard can pre-fill the form (step 2 of check-in v2).
 *
 * Auth: HMAC stay-portal token (same scheme as /api/stay/[bookingId] GET).
 * Rate limit: 5 extractions per booking per hour.
 *
 * Soft-fail on AI error: returns 200 with null fields + confidence "low"
 * so the wizard can fall through to manual entry — do NOT return 5xx for
 * a Claude timeout or low-confidence result.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await params;

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json(
      { error: "Invalid or expired stay portal link" },
      { status: 401 },
    );
  }

  const rl = await rateLimit(`extract:${bookingId}`, 5, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const form = await request.formData();
  const file = form.get("file") as File | null;
  const back = form.get("back") as File | null;
  const selfie = form.get("selfie") as File | null;
  const guestId = form.get("guestId") as string | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json({ error: "Only JPEG, PNG, WebP, HEIC images" }, { status: 415 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "File must be under 5 MB" }, { status: 413 });
  }

  const frontBuf = Buffer.from(await file.arrayBuffer());
  const frontBase64 = `data:${file.type};base64,${frontBuf.toString("base64")}`;

  let backBuf: Buffer | null = null;
  let backBase64: string | null = null;
  if (back && ALLOWED_MIME.has(back.type) && back.size <= MAX_FILE_SIZE) {
    backBuf = Buffer.from(await back.arrayBuffer());
    backBase64 = `data:${back.type};base64,${backBuf.toString("base64")}`;
  }

  let selfieBuf: Buffer | null = null;
  let selfieBase64: string | null = null;
  if (selfie && ALLOWED_MIME.has(selfie.type) && selfie.size <= MAX_FILE_SIZE) {
    selfieBuf = Buffer.from(await selfie.arrayBuffer());
    selfieBase64 = `data:${selfie.type};base64,${selfieBuf.toString("base64")}`;
  }

  const admin = createAdminClient();

  // Verify the booking exists before touching storage
  const { data: booking } = await admin
    .from("bookings")
    .select("id, guest_id")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const timestamp = Date.now();
  const ext = MIME_TO_EXT[file.type] ?? "jpg";
  const frontPath = `booking-guests/${bookingId}/extract-${timestamp}.${ext}`;
  const { error: uploadErr } = await admin.storage
    .from("documents")
    .upload(frontPath, frontBuf, { contentType: file.type, upsert: true });
  if (uploadErr) {
    console.error("[extract-doc upload]", uploadErr);
    return NextResponse.json({ error: "Storage upload failed" }, { status: 500 });
  }

  let backPath: string | null = null;
  if (back && backBuf) {
    const backExt = MIME_TO_EXT[back.type] ?? "jpg";
    backPath = `booking-guests/${bookingId}/extract-${timestamp}-back.${backExt}`;
    await admin.storage
      .from("documents")
      .upload(backPath, backBuf, { contentType: back.type, upsert: true });
  }

  let selfiePath: string | null = null;
  if (selfie && selfieBuf) {
    const selfieExt = MIME_TO_EXT[selfie.type] ?? "jpg";
    selfiePath = `booking-guests/${bookingId}/extract-${timestamp}-selfie.${selfieExt}`;
    await admin.storage
      .from("documents")
      .upload(selfiePath, selfieBuf, { contentType: selfie.type, upsert: true });
  }

  // Run AI extraction. Always returns a result (soft-fail on error).
  const extraction = await extractDocumentFields(frontBase64, backBase64);

  // De visu face match (#248). Required by IT ministerial circular
  // 2024-11-18. Only runs when a selfie is provided — the FE wizard
  // collects it in Step 1b. Soft-fails to verdict="review" so the host
  // can manually approve from the dashboard.
  const faceMatch = selfieBase64
    ? await compareFaceWithDocument(frontBase64, selfieBase64)
    : null;

  // guest_documents requires guest_id NOT NULL. Resolve via the booking's
  // primary CRM guest (same fallback pattern as guest-doc/[token]/route.ts).
  const guestIdForDoc = booking.guest_id as string | null;
  if (!guestIdForDoc) {
    console.error("[extract-doc] Could not resolve guest_id for booking", bookingId);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  const { data: doc } = await admin
    .from("guest_documents")
    .insert({
      booking_id: bookingId,
      guest_id: guestIdForDoc,
      front_photo: frontPath,
      back_photo: backPath,
      selfie_photo: selfiePath,
    })
    .select("id")
    .maybeSingle();

  // If a specific booking_guests row is provided, persist the raw extraction
  // + face-match outcome so it's available for compliance audit + host
  // approval dashboard. Auto-approve only when AI verdict is "pass" —
  // "review" / "fail" leave face_verified=false to gate the access code
  // release until the host manually approves.
  if (guestId) {
    const update: Record<string, unknown> = { extracted_fields: extraction };
    if (faceMatch) {
      update.face_match_score = faceMatch.score;
      if (faceMatch.verdict === "pass") {
        update.face_verified = true;
        update.face_verified_by = "ai";
        update.face_verified_at = new Date().toISOString();
      } else {
        // "fail" or "review" — block, await host approval.
        update.face_verified = false;
      }
    }
    await admin
      .from("booking_guests")
      .update(update)
      .eq("id", guestId)
      .eq("booking_id", bookingId);
  }

  const { confidence, ...fields } = extraction;

  return NextResponse.json({
    extracted: fields,
    confidence,
    documentId: doc?.id ?? null,
    faceMatch,
  });
}
