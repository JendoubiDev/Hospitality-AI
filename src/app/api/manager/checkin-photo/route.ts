import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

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

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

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

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();
  const ext = EXT[file.type] ?? "jpg";
  const path = `checkin/${propertyId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: upErr } = await admin.storage
    .from("room-photos")
    .upload(path, file, { contentType: file.type, upsert: true });

  if (upErr) {
    console.error("[checkin-photo] upload failed", upErr);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }

  const { data } = admin.storage.from("room-photos").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
