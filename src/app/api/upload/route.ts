import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId, getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { sniffImageType } from "@/lib/security/magic-bytes";

// M-3: SVG removed from allowlist — SVGs can carry <script> tags and become
// stored XSS once served from a public bucket with Content-Type: image/svg+xml.
// Hosts who need a vector logo should upload a rasterised PNG/WebP instead.
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

// Map MIME → file extension. Default to "jpg" so unknown types still get a
// reasonable name. SVG needs special handling because `file.type.split("/")[1]`
// would produce `svg+xml` → ugly filename + some viewers/extensions break.
function extFromMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  return mime.split("/")[1] || "jpg";
}

export async function POST(request: NextRequest) {
  // C-01: Require authentication
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const roomId = formData.get("roomId") as string | null;

    if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

    // C-01: Validate MIME type against allowlist (do not trust file extension)
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Only JPEG, PNG, WebP, and GIF images are allowed" }, { status: 415 });
    }

    // C-01: Enforce maximum file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File must be under 5 MB" }, { status: 413 });
    }

    // B-7: don't trust the client-declared Content-Type — sniff the real bytes.
    // Reject anything that isn't an actual allowed image (e.g. an HTML/SVG/script
    // payload mislabeled as image/png that would become stored XSS in the public
    // bucket). Use the sniffed type as the source of truth for storage too.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sniffed = sniffImageType(bytes);
    if (!sniffed || !ALLOWED_MIME_TYPES.has(sniffed)) {
      return NextResponse.json({ error: "File content does not match an allowed image type" }, { status: 415 });
    }

    const admin = createAdminClient();

    // The "branding" sentinel is the property-logo upload path from
    // /manager/settings/property — there's no real room behind it. The
    // earlier code treated branding like a room id and rejected with 403
    // because no `rooms.id = "branding"` row exists. Special-case it: skip
    // the room-ownership check and the rooms.photos update, and use a
    // dedicated `branding/<propertyId>-...` filename for storage hygiene.
    const isBranding = roomId === "branding";

    let propertyId: string | null = null;
    if (isBranding) {
      // Auth already ran above; resolve the host's property to scope the
      // file name. If the user has no property yet (mid-setup), fall back
      // to a per-user prefix so uploads still land somewhere sane.
      try {
        propertyId = await getPropertyId();
      } catch {
        propertyId = null;
      }
    } else if (roomId) {
      // C-01: Verify room ownership — room must belong to ANY property the
      // user owns or collaborates on (multi-property safe — was failing for
      // rooms outside the cookie-active property).
      const ownedIds = await getOwnedPropertyIds(auth.user.id);
      if (ownedIds.length === 0) {
        return NextResponse.json({ error: "Room not found or access denied" }, { status: 403 });
      }
      const { data: room } = await admin
        .from("rooms")
        .select("property_id")
        .eq("id", roomId)
        .in("property_id", ownedIds)
        .maybeSingle();

      if (!room) {
        return NextResponse.json({ error: "Room not found or access denied" }, { status: 403 });
      }
      propertyId = (room.property_id as string | null) ?? null;
    }

    const ext = extFromMime(sniffed);
    const fileName = isBranding
      ? `branding/${propertyId ?? auth.user.id}-${Date.now()}.${ext}`
      : `${roomId || "temp"}-${Date.now()}.${ext}`;

    const { error: uploadError } = await admin.storage
      .from("room-photos")
      .upload(fileName, file, { contentType: sniffed, upsert: true });

    if (uploadError) return NextResponse.json({ error: "Internal server error" }, { status: 500 });

    const { data: urlData } = admin.storage
      .from("room-photos")
      .getPublicUrl(fileName);

    // Update the room's photos array — only when a real room id is in play.
    // The branding path stores the logo URL on properties.settings.logoUrl
    // through the regular Save flow on the settings page, not here.
    if (roomId && !isBranding) {
      const { data: room } = await admin
        .from("rooms")
        .select("photos")
        .eq("id", roomId)
        .single();

      const photos = [...((room?.photos as string[]) || []), urlData.publicUrl];
      await admin.from("rooms").update({ photos }).eq("id", roomId);
    }

    return NextResponse.json({ url: urlData.publicUrl });
  } catch (err) {
    console.error("[api/upload POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
