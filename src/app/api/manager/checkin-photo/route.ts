import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);
const MAX = 5 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

// 10 years — effectively permanent for a check-in-instruction photo, but the
// bucket is private (migration 117) so the URL only works with this signature.
const SIGNED_URL_EXPIRY_SECONDS = 10 * 365 * 24 * 60 * 60;

// B·N-1: magic-byte sniff so a spoofed Content-Type (client-controlled) can't
// smuggle an arbitrary file past the MIME allowlist — mirrors the intent of
// B-7 on the sibling /api/upload route. JPEG/PNG/WebP have fixed byte
// signatures; HEIC/HEIF is an ISO-BMFF container identified by the `ftyp` box
// at offset 4 rather than a leading magic number.
async function sniffMismatch(file: File, declaredType: string): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  switch (declaredType) {
    case "image/jpeg":
      return !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
    case "image/png":
      return !(
        head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47 &&
        head[4] === 0x0d && head[5] === 0x0a && head[6] === 0x1a && head[7] === 0x0a
      );
    case "image/webp":
      return !(
        head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 && // "RIFF"
        head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50 // "WEBP"
      );
    case "image/heic":
    case "image/heif": {
      const brand = String.fromCharCode(head[4], head[5], head[6], head[7]);
      return brand !== "ftyp";
    }
    default:
      return true;
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  // B·N-1: no rate limit existed on this upload route.
  const rl = await rateLimit(`checkin-photo:${auth.user.id}`, 20, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const fd = await request.formData();
  const file = fd.get("file") as File | null;
  const propertyId = fd.get("propertyId") as string | null;

  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (!propertyId) return NextResponse.json({ error: "Missing propertyId" }, { status: 400 });

  if (!ALLOWED.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP or HEIC images are allowed" },
      { status: 415 },
    );
  }

  if (file.size > MAX) {
    return NextResponse.json({ error: "File must be under 5 MB" }, { status: 413 });
  }

  if (await sniffMismatch(file, file.type)) {
    return NextResponse.json(
      { error: "File content does not match its declared type" },
      { status: 415 },
    );
  }

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();
  const ext = EXT[file.type] ?? "jpg";
  const path = `checkin/${propertyId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  // B-8: private bucket (migration 117) — no public getPublicUrl. A guest-
  // facing signed URL is minted once at upload time and stored as-is by the
  // caller, same shape as before, so nothing downstream needs to change.
  const { error: upErr } = await admin.storage
    .from("checkin-photos")
    .upload(path, file, { contentType: file.type, upsert: true });

  if (upErr) {
    console.error("[checkin-photo] upload failed", upErr);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }

  const { data, error: signErr } = await admin.storage
    .from("checkin-photos")
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);

  if (signErr || !data) {
    console.error("[checkin-photo] sign failed", signErr);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }

  return NextResponse.json({ url: data.signedUrl });
}
