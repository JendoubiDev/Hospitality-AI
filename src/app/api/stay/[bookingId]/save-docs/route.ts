import { NextRequest, NextResponse } from "next/server";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/stay/[bookingId]/save-docs?token=<HMAC>
 *
 * Multipart upload: doc front + (optionally) doc back + selfie video.
 * Stores files under booking-docs/{bookingId}/ in the "documents" bucket.
 * Updates the most recent booking_guests row with the storage paths.
 *
 * Fields:
 *   front        — doc front image (required)
 *   back         — doc back image (optional)
 *   selfie_video — selfie video blob (optional, webm/mp4)
 *
 * Response: { paths: { front, back?, selfieVideo? } }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await params;

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json({ error: "Invalid or expired stay portal link" }, { status: 401 });
  }

  // Rate limit: 10 saves per booking per hour (covers retries)
  const rl = await rateLimit(`save-docs:${bookingId}`, 10, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart body" }, { status: 400 });
  }

  const frontFile = formData.get("front") as File | null;
  const backFile = formData.get("back") as File | null;
  const videoFile = formData.get("selfie_video") as File | Blob | null;

  if (!frontFile) {
    return NextResponse.json({ error: "front is required" }, { status: 400 });
  }

  const admin = createAdminClient();
  const ts = Date.now();
  const paths: Record<string, string> = {};

  // Strip MIME parameters before sending Content-Type to Supabase storage.
  // MediaRecorder produces blobs typed `video/webm;codecs=vp9` (or similar),
  // which doesn't exact-match the bucket allowlist entry `video/webm` →
  // storage rejects with a MIME error → entire route returns 500.
  // Splitting on ';' keeps just the bare type/subtype.
  function bareMime(mime: string | undefined, fallback: string): string {
    return (mime || fallback).split(";")[0].trim();
  }

  // Map a bare MIME to a sensible filename extension. Falls back to "jpg" /
  // "webm" if the type is unknown so the file is still stored.
  const MIME_TO_EXT: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/heif": "heif",
    "video/webm": "webm",
    "video/mp4": "mp4",
  };

  async function uploadFile(file: File | Blob, name: string, mimeType: string): Promise<string> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const path = `booking-docs/${bookingId}/${name}`;
    const { error } = await admin.storage
      .from("documents")
      .upload(path, bytes, { contentType: mimeType, upsert: true });
    if (error) throw new Error(`Storage upload failed (mime=${mimeType}): ${error.message}`);
    return path;
  }

  try {
    // Front document image
    const frontMime = bareMime(frontFile.type, "image/jpeg");
    const frontExt = MIME_TO_EXT[frontMime] ?? "jpg";
    paths.front = await uploadFile(frontFile, `doc-front-${ts}.${frontExt}`, frontMime);

    // Back document image (optional)
    if (backFile && backFile.size > 0) {
      const backMime = bareMime(backFile.type, "image/jpeg");
      const backExt = MIME_TO_EXT[backMime] ?? "jpg";
      paths.back = await uploadFile(backFile, `doc-back-${ts}.${backExt}`, backMime);
    }

    // Selfie video (optional). Same MIME-strip rationale as above —
    // MediaRecorder's codec parameter would otherwise break the upload.
    if (videoFile && videoFile.size > 0) {
      const rawMime = videoFile instanceof File ? videoFile.type : undefined;
      const videoMime = bareMime(rawMime, "video/webm");
      const videoExt = MIME_TO_EXT[videoMime] ?? "webm";
      paths.selfieVideo = await uploadFile(videoFile, `selfie-${ts}.${videoExt}`, videoMime);
    }
  } catch (err) {
    console.error("[save-docs] upload failed", err);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }

  // Update most recent booking_guests row with storage paths
  try {
    const { data: bgRow } = await admin
      .from("booking_guests")
      .select("id, extracted_fields")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (bgRow) {
      const existingFields =
        bgRow.extracted_fields !== null &&
        typeof bgRow.extracted_fields === "object" &&
        !Array.isArray(bgRow.extracted_fields)
          ? (bgRow.extracted_fields as Record<string, unknown>)
          : {};

      await admin
        .from("booking_guests")
        .update({
          extracted_fields: { ...existingFields, doc_storage_paths: paths },
        })
        .eq("id", bgRow.id)
        .eq("booking_id", bookingId);
    }
  } catch (err) {
    // Non-fatal: paths are still returned so client knows upload succeeded
    console.error("[save-docs] DB update failed", err);
  }

  return NextResponse.json({ paths });
}
