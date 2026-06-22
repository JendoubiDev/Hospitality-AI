import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateBookingGuestToken } from "@/lib/booking-guests/token";
import { rateLimit, isE2ERateLimitBypass } from "@/lib/rate-limit";
import { extractDocumentFields } from "@/lib/ai/extract-document-fields";
import { compareFaceWithDocument } from "@/lib/ai/face-match";
import { checkLiveness } from "@/lib/ai/liveness-didit";

// AI chain (extraction + face-match + liveness) can hit ~12-15 s on cold start.
export const maxDuration = 60;
export const runtime = "nodejs";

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
 * POST /api/guest-doc/[token]/extract
 *
 * Phase 1 of the two-phase guest-doc flow. Accepts front + optional back +
 * optional selfie, uploads to storage, runs AI extraction + face match +
 * liveness in parallel, stores preliminary results on booking_guests, and
 * returns extracted fields for the guest to review.
 *
 * Does NOT set consent_given_at — that is finalised by POST /api/guest-doc/[token].
 *
 * Auth: per-guest HMAC upload token (booking_guests.doc_upload_token).
 * Rate limit: 5 extractions per hour per IP.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  // E2E bypass (double-locked off prod, same pattern as the booking routes):
  // the per-IP extraction cap accumulates across the suite's companion runs,
  // which 429s under repeated local/CI runs. Skip the limiter only in E2E.
  const e2eBypass = isE2ERateLimitBypass();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  if (!e2eBypass) {
    const rl = await rateLimit(`guest-doc-extract:${ip}`, 5, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }

  const admin = createAdminClient();
  const { data: guest } = await admin
    .from("booking_guests")
    .select(
      "id, full_name, email, doc_upload_token_expires_at, booking_id, document_id, ai_verification_status",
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

  if (guest.document_id) {
    const lockedStatuses = ["verified", "manual_uploaded", "manual_review"];
    if (lockedStatuses.includes(guest.ai_verification_status as string)) {
      return NextResponse.json(
        { error: "Document already submitted — contact your host if you need to resubmit" },
        { status: 409 },
      );
    }
  }

  const form = await request.formData();
  const file = form.get("file") as File | null;
  const back = form.get("back") as File | null;
  const selfie = form.get("selfie") as File | null;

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

  // Upload files to storage.
  const ext = MIME_TO_EXT[file.type] ?? "jpg";
  const timestamp = Date.now();
  const frontPath = `booking-guests/${guest.id}/guest-doc-${timestamp}.${ext}`;
  const { error: uploadErr } = await admin.storage
    .from("documents")
    .upload(frontPath, frontBuf, { contentType: file.type, upsert: true });
  if (uploadErr) {
    console.error("[guest-doc/extract upload]", uploadErr);
    return NextResponse.json({ error: "Storage upload failed" }, { status: 500 });
  }

  let backPath: string | null = null;
  if (back && backBuf) {
    backPath = `booking-guests/${guest.id}/guest-doc-${timestamp}-back.${MIME_TO_EXT[back.type] ?? "jpg"}`;
    await admin.storage
      .from("documents")
      .upload(backPath, backBuf, { contentType: back.type, upsert: true });
  }

  let selfiePath: string | null = null;
  if (selfie && selfieBuf) {
    selfiePath = `booking-guests/${guest.id}/guest-doc-${timestamp}-selfie.${MIME_TO_EXT[selfie.type] ?? "jpg"}`;
    await admin.storage
      .from("documents")
      .upload(selfiePath, selfieBuf, { contentType: selfie.type, upsert: true });
  }

  // Resolve CRM guest_id for guest_documents FK.
  // #315: match/insert by lowercased email (booking_guests.email is already
  // lowercased, but normalize here too so the CRM row is never case-split).
  let guestIdForDoc: string | null = null;
  if (guest.email) {
    const crmEmail = guest.email.trim().toLowerCase();
    const { data: existingCrm } = await admin
      .from("guests")
      .select("id")
      .eq("email", crmEmail)
      .maybeSingle();
    if (existingCrm?.id) {
      guestIdForDoc = existingCrm.id as string;
    } else {
      const { data: newCrm } = await admin
        .from("guests")
        .insert({ name: guest.full_name, email: crmEmail })
        .select("id")
        .maybeSingle();
      guestIdForDoc = (newCrm?.id as string) ?? null;
    }
  }
  if (!guestIdForDoc) {
    const { data: bookingRow } = await admin
      .from("bookings")
      .select("guest_id")
      .eq("id", guest.booking_id)
      .maybeSingle();
    guestIdForDoc = (bookingRow?.guest_id as string) ?? null;
  }
  if (!guestIdForDoc) {
    console.error("[guest-doc/extract] Could not resolve guest_id");
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  // AI extraction + face match + liveness in parallel.
  const [extractionResult, faceMatchResult, livenessResult] = await Promise.allSettled([
    extractDocumentFields(frontBase64, backBase64),
    selfieBase64 ? compareFaceWithDocument(frontBase64, selfieBase64) : Promise.resolve(null),
    selfieBase64 ? checkLiveness(selfieBase64) : Promise.resolve(null),
  ]);

  const extraction =
    extractionResult.status === "fulfilled"
      ? extractionResult.value
      : { firstName: null, lastName: null, sex: null, birthDate: null,
          birthPlaceCountry: null, nationality: null, docType: null,
          docNumber: null, docIssuingCountry: null, confidence: "low" as const };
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
    console.warn("[liveness] provider unavailable", { reason, token: token.slice(0, 8) });
    try {
      const Sentry = await import("@sentry/nextjs");
      Sentry.captureMessage("liveness.verification_failed", {
        level: "warning",
        tags: { feature: "liveness", provider: "didit" },
        extra: { token: token.slice(0, 8), reason },
      });
    } catch {
      // Sentry not available — console.warn already captured.
    }
  }

  // Insert guest_documents row.
  const { data: doc } = await admin
    .from("guest_documents")
    .insert({
      booking_id: guest.booking_id,
      guest_id: guestIdForDoc,
      doc_type: "passport", // placeholder — authoritative type lives in extracted_fields
      doc_number: extraction.docNumber ?? "",
      nationality: extraction.nationality ?? "",
      token: randomBytes(32).toString("hex"),
      front_photo: frontPath,
      back_photo: backPath,
      selfie_photo: selfiePath,
    })
    .select("id")
    .maybeSingle();

  // Persist extraction + face/liveness results on booking_guests.
  const extractedForRow = {
    ...extraction,
    ...(faceMatch ? { face_providers: faceMatch.providers } : {}),
    ...(liveness ? { liveness } : {}),
  };
  const update: Record<string, unknown> = {
    document_id: doc?.id ?? null,
    extracted_fields: extractedForRow,
  };
  if (faceMatch) {
    update.face_match_score = faceMatch.score;
    update.face_verified_by = "ai";
    update.face_verified_at = new Date().toISOString();
    const facePass = faceMatch.verdict === "pass";
    // liveness null = no selfie submitted at all → don't auto-approve (face_verified stays false).
    // liveness present → both must pass for auto-approval.
    const livenessPass = liveness !== null && liveness.verdict === "pass";
    update.face_verified = facePass && livenessPass;
  }

  await admin
    .from("booking_guests")
    .update(update)
    .eq("id", guest.id);

  const { confidence, ...fields } = extraction;

  return NextResponse.json({
    extracted: fields,
    confidence,
    documentId: doc?.id ?? null,
    faceMatch,
    liveness,
  });
}
