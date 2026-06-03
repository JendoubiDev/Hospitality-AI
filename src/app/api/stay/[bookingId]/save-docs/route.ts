import { NextRequest, NextResponse } from "next/server";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

// Per-field size caps. Match `guest-doc/extract/route.ts` (5 MB images) and
// cap video at 30 MB which is also the bucket's `file_size_limit`. The
// per-field guard returns a clean 413 long before the Lambda body limit or
// the bucket policy kicks in with an opaque error.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

// Bucket allowlist mirror — kept in sync with the `documents` bucket
// policy (`allowed_mime_types`). Anything outside this set is rejected at
// the route boundary rather than letting the Supabase storage layer 4xx.
const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif",
]);
const ALLOWED_VIDEO_MIME = new Set([
  "video/webm", "video/mp4",
]);

/**
 * POST /api/stay/[bookingId]/save-docs?token=<HMAC>&guestId=<uuid>
 *
 * Multipart upload: doc front + (optionally) doc back + selfie video.
 * Stores files under booking-docs/{bookingId}/ in the "documents" bucket.
 *
 * Updates the booking_guests row matched by `guestId` (preferred) or — for
 * backwards-compat with older clients — the most recent booking_guests row
 * for the booking. The multi-guest StepShare flow MUST pass guestId so each
 * companion's paths land on their own row instead of overwriting the booker's.
 *
 * Fields:
 *   front        — doc front image (required, ≤5 MB, jpeg/png/webp/heic/heif)
 *   back         — doc back image (optional, ≤5 MB)
 *   selfie_video — selfie video blob (optional, ≤30 MB, webm/mp4)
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
  const guestIdParam = request.nextUrl.searchParams.get("guestId");

  if (!frontFile) {
    return NextResponse.json({ error: "front is required" }, { status: 400 });
  }

  // Per-field MIME + size validation. Reject at the boundary so the bucket
  // policy never has to fail us with an opaque 4xx mid-upload — same posture
  // as `guest-doc/[token]/extract/route.ts`.
  function validateImage(file: File | null, label: string): NextResponse | null {
    if (!file || file.size === 0) return null;
    const bare = (file.type || "").split(";")[0].trim();
    if (!ALLOWED_IMAGE_MIME.has(bare)) {
      return NextResponse.json(
        { error: `${label}: unsupported type (${bare || "unknown"})` },
        { status: 415 },
      );
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: `${label}: must be ≤ 5 MB` },
        { status: 413 },
      );
    }
    return null;
  }
  const frontErr = validateImage(frontFile, "front");
  if (frontErr) return frontErr;
  const backErr = validateImage(backFile, "back");
  if (backErr) return backErr;
  if (videoFile && videoFile.size > 0) {
    const bare = (videoFile instanceof File ? videoFile.type : "video/webm").split(";")[0].trim();
    if (!ALLOWED_VIDEO_MIME.has(bare)) {
      return NextResponse.json(
        { error: `selfie_video: unsupported type (${bare || "unknown"})` },
        { status: 415 },
      );
    }
    if (videoFile.size > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: "selfie_video: must be ≤ 30 MB" },
        { status: 413 },
      );
    }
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

  // Update the target booking_guests row with storage paths.
  //
  // Multi-guest selection: prefer the explicit `?guestId=` query param so the
  // wizard's StepShare flow can pin each companion's docs to the right row.
  // Without it, two companions saving in parallel would both land on the
  // "most recent" row and clobber each other. The id must also belong to
  // this booking (defense-in-depth: the token is booking-scoped, but the
  // query param is client-controlled).
  //
  // Fall back to the most-recent row only when `guestId` is absent — this
  // preserves backwards-compat for older single-guest clients during rollout.
  try {
    const bgQuery = admin
      .from("booking_guests")
      .select("id, extracted_fields")
      .eq("booking_id", bookingId);

    const { data: bgRow } = guestIdParam
      ? await bgQuery.eq("id", guestIdParam).maybeSingle()
      : await bgQuery.order("created_at", { ascending: false }).limit(1).maybeSingle();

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
    } else if (guestIdParam) {
      // guestId was passed but no row matched this booking — log so we can
      // catch a client/server contract drift (e.g. stale wizard state).
      console.warn("[save-docs] guestId not found in booking", { bookingId, guestIdParam });
    }
  } catch (err) {
    // Non-fatal: paths are still returned so client knows upload succeeded
    console.error("[save-docs] DB update failed", err);
  }

  return NextResponse.json({ paths });
}
