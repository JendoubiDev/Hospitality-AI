import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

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

    const admin = createAdminClient();

    // C-01: Verify room ownership — room must belong to the authenticated user's property
    if (roomId) {
      const propertyId = await getPropertyId();
      const { data: room } = await admin
        .from("rooms")
        .select("id")
        .eq("id", roomId)
        .eq("property_id", propertyId)
        .single();

      if (!room) {
        return NextResponse.json({ error: "Room not found or access denied" }, { status: 403 });
      }
    }

    const ext = file.type.split("/")[1] || "jpg";
    const fileName = `${roomId || "temp"}-${Date.now()}.${ext}`;

    const { error: uploadError } = await admin.storage
      .from("room-photos")
      .upload(fileName, file, { contentType: file.type, upsert: true });

    if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });

    const { data: urlData } = admin.storage
      .from("room-photos")
      .getPublicUrl(fileName);

    // Update the room's photos array
    if (roomId) {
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
