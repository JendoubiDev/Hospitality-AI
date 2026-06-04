import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildAccessWrite } from "@/lib/checkin/access-codes";

const accessInfoSchema = z.object({
  code: z.string().max(120).default(""),
  instructions: z.string().max(2000).default(""),
  photos: z.array(z.string().url()).max(3).default([]),
});

const bodySchema = z.object({
  propertyId: z.string().uuid(),
  mode: z.enum(["shared", "per_unit"]),
  shared: accessInfoSchema,
  units: z
    .array(
      z.object({
        roomId: z.string().uuid(),
        code: z.string().max(120).default(""),
        instructions: z.string().max(2000).default(""),
        photos: z.array(z.string().url()).max(3).default([]),
      }),
    )
    .max(50),
});

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const { propertyId, mode, shared, units } = parsed.data;

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const write = buildAccessWrite(mode, shared, units);
  const admin = createAdminClient();

  const { error: propErr } = await admin
    .from("properties")
    .update({ access_info: write.propertyAccessInfo })
    .eq("id", propertyId);
  if (propErr) {
    console.error("[property-access-codes] property update failed", propErr);
    return NextResponse.json({ error: "Save failed" }, { status: 500 });
  }

  // Only touch rooms that belong to this property (defense for multi-property owners).
  const roomIds = write.roomUpdates.map((r) => r.roomId);
  let ownedRoomIds = new Set<string>();
  if (roomIds.length > 0) {
    const { data: ownedRooms } = await admin
      .from("rooms")
      .select("id")
      .eq("property_id", propertyId)
      .in("id", roomIds);
    ownedRoomIds = new Set((ownedRooms ?? []).map((r) => r.id as string));
  }

  for (const ru of write.roomUpdates) {
    if (!ownedRoomIds.has(ru.roomId)) continue; // skip rooms not in this property
    const { error: roomErr } = await admin
      .from("rooms")
      .update({ access_info: ru.accessInfo })
      .eq("id", ru.roomId);
    if (roomErr) {
      console.error("[property-access-codes] room update failed", {
        roomId: ru.roomId,
        roomErr,
      });
      return NextResponse.json({ error: "Save failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
