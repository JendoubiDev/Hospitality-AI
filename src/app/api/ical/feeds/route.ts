import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { randomBytes } from "crypto";
import { assertExternalUrl } from "@/lib/utils/safe-fetch-url";

async function assertRoomInProperty(roomId: string, propertyId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("rooms")
    .select("id")
    .eq("id", roomId)
    .eq("property_id", propertyId)
    .maybeSingle();
  return !!data;
}

async function assertFeedInProperty(feedId: string, propertyId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("ical_feeds")
    .select("id")
    .eq("id", feedId)
    .eq("property_id", propertyId)
    .maybeSingle();
  return !!data;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const roomId = request.nextUrl.searchParams.get("roomId");
  if (!roomId) {
    return NextResponse.json({ error: "Missing roomId" }, { status: 400 });
  }

  const propertyId = await getPropertyId();
  if (!(await assertRoomInProperty(roomId, propertyId))) {
    return NextResponse.json({ error: "Room not found in your property" }, { status: 403 });
  }

  const { supabase } = auth;
  const { data, error } = await supabase
    .from("ical_feeds")
    .select("*")
    .eq("room_id", roomId)
    .eq("property_id", propertyId)
    .order("created_at");

  if (error) return NextResponse.json({ error: "Failed to load feeds" }, { status: 500 });
  return NextResponse.json(data || []);
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json();
  const { roomId, direction, channel, url } = body;

  if (!roomId || !direction) {
    return NextResponse.json({ error: "Missing roomId or direction" }, { status: 400 });
  }

  const propertyId = await getPropertyId();
  if (!(await assertRoomInProperty(roomId, propertyId))) {
    return NextResponse.json({ error: "Room not found in your property" }, { status: 403 });
  }

  const admin = createAdminClient();

  if (direction === "export") {
    const { data: existing } = await admin
      .from("ical_feeds")
      .select("id, export_token")
      .eq("room_id", roomId)
      .eq("direction", "export")
      .single();

    if (existing) {
      return NextResponse.json(existing);
    }

    const exportToken = randomBytes(24).toString("hex");
    const { data, error } = await admin
      .from("ical_feeds")
      .insert({
        room_id: roomId,
        property_id: propertyId,
        direction: "export",
        channel: "bedly",
        export_token: exportToken,
        enabled: true,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: "Failed to create export feed" }, { status: 500 });
    return NextResponse.json(data);
  }

  if (direction === "import") {
    if (!url || !channel) {
      return NextResponse.json({ error: "Missing url or channel for import" }, { status: 400 });
    }

    try {
      await assertExternalUrl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid URL";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const { data, error } = await admin
      .from("ical_feeds")
      .insert({
        room_id: roomId,
        property_id: propertyId,
        direction: "import",
        channel,
        url,
        enabled: true,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: "Failed to create import feed" }, { status: 500 });
    return NextResponse.json(data);
  }

  return NextResponse.json({ error: "Invalid direction" }, { status: 400 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const feedId = request.nextUrl.searchParams.get("id");
  if (!feedId) {
    return NextResponse.json({ error: "Missing feed id" }, { status: 400 });
  }

  const propertyId = await getPropertyId();
  if (!(await assertFeedInProperty(feedId, propertyId))) {
    return NextResponse.json({ error: "Feed not found in your property" }, { status: 403 });
  }

  const admin = createAdminClient();
  await admin.from("ical_blocks").delete().eq("feed_id", feedId);
  const { error } = await admin.from("ical_feeds").delete().eq("id", feedId);

  if (error) return NextResponse.json({ error: "Failed to delete feed" }, { status: 500 });
  return NextResponse.json({ success: true });
}
