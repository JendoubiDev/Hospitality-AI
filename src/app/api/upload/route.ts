import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const roomId = formData.get("roomId") as string;

    if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });

    const supabase = createAdminClient();
    const ext = file.name.split(".").pop() || "jpg";
    const fileName = `${roomId || "temp"}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("room-photos")
      .upload(fileName, file, { contentType: file.type, upsert: true });

    if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });

    const { data: urlData } = supabase.storage
      .from("room-photos")
      .getPublicUrl(fileName);

    // If roomId, update the room's photos array
    if (roomId) {
      const { data: room } = await supabase
        .from("rooms")
        .select("photos")
        .eq("id", roomId)
        .single();

      const photos = [...((room?.photos as string[]) || []), urlData.publicUrl];
      await supabase.from("rooms").update({ photos }).eq("id", roomId);
    }

    return NextResponse.json({ url: urlData.publicUrl });
  } catch (err) {
    console.error("[api/upload POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
