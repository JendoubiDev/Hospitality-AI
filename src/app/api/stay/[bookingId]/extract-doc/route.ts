import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { extractDocumentFields } from "@/lib/ai/extract-document-fields";
import { compareFaceWithDocument } from "@/lib/ai/face-match";
import { checkLiveness } from "@/lib/ai/liveness-didit";

// AI chain (extraction + face-match + liveness) can hit ~12-15 s on cold start.
export const maxDuration = 60;
export const runtime = "nodejs";

// guest_documents.doc_type has a CHECK constraint allowing only the legacy
// enum values. Map the wizard's wider docType set down to what the column
// will accept. Passport is the safe default — the authoritative doc type
// for the wizard lives on booking_guests.extracted_fields.docType anyway.
const LEGACY_DOC_TYPE: Record<string, "passport" | "id_card" | "driving_license"> = {
  passport: "passport",
  identity_card: "id_card",
  drivers_license: "driving_license",
  residence_permit: "passport",
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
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
  if (selfie) {
    if (!ALLOWED_MIME.has(selfie.type)) {
      return NextResponse.json({ error: "Selfie must be JPEG, PNG, WebP, or HEIC" }, { status: 415 });
    }
    if (selfie.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Selfie must be under 5 MB" }, { status: 413 });
    }
    selfieBuf = Buffer.from(await selfie.arrayBuffer());
    selfieBase64 = `data:${selfie.type};base64,${selfieBuf.toString("base64")}`;
  }

  const admin = createAdminClient();

  // Verify the booking exists and is not locked before touching storage.
  const { data: booking } = await admin
    .from("bookings")
    .select("id, guest_id, checkin_status")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Reject doc re-upload after compliance has been successfully submitted —
  // mutating data post-registration is not legal under TULPS/Alloggiati rules.
  const { count: lockCount } = await admin
    .from("compliance_submissions")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("success", true);
  if ((lockCount ?? 0) > 0) {
    return NextResponse.json(
      { error: "Compliance already submitted — contact your host to make changes" },
      { status: 409 },
    );
  }

  // guest_documents requires guest_id NOT NULL. Check early before uploading
  // to avoid orphaned storage objects on error.
  const guestIdForDoc = booking.guest_id as string | null;
  if (!guestIdForDoc) {
    console.error("[extract-doc] Could not resolve guest_id for booking", bookingId);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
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

  // D-11 (audit): kick off doc extraction concurrently with face-match +
  // liveness — they're independent (extraction reads the document; face/liveness
  // read the selfie), so awaiting extraction first wasted a full model
  // round-trip. Started here, awaited after the face/liveness batch below.
  const extractionPromise = extractDocumentFields(frontBase64, backBase64);

  // De visu face match + liveness run in parallel when a selfie is present.
  // Both soft-fail to "review" so the host queue catches any provider outage.
  const [faceMatchResult, livenessResult] = await Promise.allSettled([
    selfieBase64 ? compareFaceWithDocument(frontBase64, selfieBase64) : Promise.resolve(null),
    selfieBase64 ? checkLiveness(selfieBase64) : Promise.resolve(null),
  ]);
  const faceMatch = faceMatchResult.status === "fulfilled" ? faceMatchResult.value : null;
  const liveness = livenessResult.status === "fulfilled" ? livenessResult.value : null;

  // #284 — differentiate "no selfie provided" (intentional, no log) from
  // "Didit API outage / rejected promise" (silent degradation that floods
  // manual review with no host visibility). Only fire the alert when a
  // selfie was actually sent but the verification didn't run.
  if (selfieBase64 && liveness === null) {
    const reason =
      livenessResult.status === "rejected"
        ? (livenessResult.reason as Error)?.message ?? "unknown_error"
        : "verifier_returned_null";
    console.warn("[liveness] provider unavailable", { reason, bookingId });
    try {
      const Sentry = await import("@sentry/nextjs");
      Sentry.captureMessage("liveness.verification_failed", {
        level: "warning",
        tags: { feature: "liveness", provider: "didit" },
        extra: { bookingId, reason },
      });
    } catch {
      // Sentry not available — console.warn already captured.
    }
  }

  // Await extraction now (it ran alongside face-match + liveness above).
  // Always returns a result (soft-fail on error).
  const extraction = await extractionPromise;

  // guest_documents has 4 NOT NULL columns the wizard doesn't natively
  // own (doc_type/doc_number/nationality/token). Fill them from the AI
  // extraction when present, fall back to placeholders that satisfy the
  // CHECK constraint. The wizard's authoritative copy lives on
  // booking_guests.extracted_fields — this row exists primarily so the
  // host can re-fetch the photos for audit.
  const docTypeForRow = LEGACY_DOC_TYPE[extraction.docType ?? ""] ?? "passport";
  const { data: doc, error: docErr } = await admin
    .from("guest_documents")
    .insert({
      booking_id: bookingId,
      guest_id: guestIdForDoc,
      doc_type: docTypeForRow,
      doc_number: extraction.docNumber ?? "",
      nationality: extraction.nationality ?? "",
      token: randomBytes(32).toString("hex"),
      front_photo: frontPath,
      back_photo: backPath,
      selfie_photo: selfiePath,
      // Authoritative server-side biometric snapshot. The booker has no
      // booking_guests row yet, so the manifest PATCH reads face_verified
      // from HERE (by documentId) instead of trusting the client (#303).
      ai_result: {
        faceMatchScore: faceMatch?.score ?? null,
        faceMatchVerdict: faceMatch?.verdict ?? null,
        livenessScore: liveness?.score ?? null,
        livenessVerdict: liveness?.verdict ?? null,
      },
    })
    .select("id")
    .maybeSingle();
  if (docErr) {
    // Don't 5xx — booking_guests update still has value, and the host can
    // re-trigger this from the wizard. But log loudly so we catch it.
    console.error("[extract-doc] guest_documents insert failed", docErr);
  }

  // If a specific booking_guests row is provided, persist the raw extraction
  // + face-match outcome so it's available for compliance audit + host
  // approval dashboard. Auto-approve only when AI verdict is "pass" —
  // "review" / "fail" leave face_verified=false to gate the access code
  // release until the host manually approves.
  if (guestId) {
    // Persist raw per-provider scores (Didit + Claude) alongside the
    // extraction so we have ground truth for threshold tuning and audit.
    // Lives in the JSON blob to avoid a schema migration in the pilot
    // window (#252).
    const extractedForRow = {
      ...extraction,
      ...(faceMatch ? { face_providers: faceMatch.providers } : {}),
      ...(liveness ? { liveness } : {}),
    };
    const update: Record<string, unknown> = { extracted_fields: extractedForRow };
    if (faceMatch) {
      update.face_match_score = faceMatch.score;
      if (typeof liveness?.score === "number") update.liveness_score = liveness.score;
      if (typeof liveness?.verdict === "string") update.liveness_verdict = liveness.verdict;
      // face_verified_by="ai" records WHICH system ran the check, not whether
      // it passed. Combined with face_verified_at it lets the dashboard
      // distinguish: null=no selfie ever submitted, false=AI ran+rejected,
      // true=AI ran+approved. Migration 081 CHECK allows "ai"|"host" for both
      // outcomes — "ai" here means "AI attempted this check", not "AI approved".
      update.face_verified_by = "ai";
      update.face_verified_at = new Date().toISOString();
      // Both face match AND liveness must pass for auto-approval.
      // liveness null = no selfie → don't auto-approve; host must verify.
      // A "review" or "fail" on either sends to the host review queue.
      const facePass = faceMatch.verdict === "pass";
      const livenessPass = liveness !== null && liveness.verdict === "pass";
      update.face_verified = facePass && livenessPass;
    }
    const { error: bgErr } = await admin
      .from("booking_guests")
      .update(update)
      .eq("id", guestId)
      .eq("booking_id", bookingId);
    if (bgErr) {
      console.error("[extract-doc] booking_guests update failed", bgErr);
    }
  }

  const { confidence, ...fields } = extraction;

  return NextResponse.json({
    extracted: fields,
    confidence,
    documentId: doc?.id ?? null,
    faceMatch,
    liveness,
  });
}
