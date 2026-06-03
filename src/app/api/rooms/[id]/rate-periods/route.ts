import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

const periodSchema = z.object({
  name: z.string().min(1).max(80),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  nightly_price: z.number().min(0),
  weekend_price: z.number().min(0).nullable().optional(),
  recurring_yearly: z.boolean().optional(),
  apply_to_all_rooms: z.boolean().optional(),
});

// Check the room belongs to ANY property the user owns or collaborates on
// (multi-property hosts like Andrea have 3 properties; `getPropertyId()`
// singular would falsely 404 when editing rooms outside the active property).
async function assertRoomOwnership(roomId: string, userId: string): Promise<boolean> {
  const ownedIds = await getOwnedPropertyIds(userId);
  if (ownedIds.length === 0) return false;
  const admin = createAdminClient();
  const { data } = await admin
    .from("rooms")
    .select("id")
    .eq("id", roomId)
    .in("property_id", ownedIds)
    .maybeSingle();
  return !!data;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: roomId } = await params;
  if (!(await assertRoomOwnership(roomId, auth.user.id))) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("room_rate_periods")
    .select("id, name, start_date, end_date, nightly_price, weekend_price, recurring_yearly")
    .eq("room_id", roomId)
    .order("start_date");

  if (error) return NextResponse.json({ error: "Failed to load rate periods" }, { status: 500 });
  return NextResponse.json(data ?? []);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: roomId } = await params;
  if (!(await assertRoomOwnership(roomId, auth.user.id))) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = periodSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid" }, { status: 400 });
  }

  if (parsed.data.start_date > parsed.data.end_date) {
    return NextResponse.json({ error: "start_date must be ≤ end_date" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { apply_to_all_rooms, ...periodFields } = parsed.data;

  if (apply_to_all_rooms) {
    // Fetch sibling rooms in the same property (including the room the
    // request was made on). Insert one row per room with identical price.
    // Host sees the resulting periods as a fan-out and can scale each
    // independently after the fact.
    const { data: anchorRoom } = await admin
      .from("rooms")
      .select("property_id")
      .eq("id", roomId)
      .single();
    if (!anchorRoom?.property_id) {
      return NextResponse.json({ error: "Room property not found" }, { status: 500 });
    }
    const { data: siblings } = await admin
      .from("rooms")
      .select("id")
      .eq("property_id", anchorRoom.property_id)
      .eq("active", true);
    const siblingIds = (siblings ?? []).map((r) => r.id);
    if (siblingIds.length === 0) {
      return NextResponse.json({ error: "No rooms found in property" }, { status: 500 });
    }
    const rows = siblingIds.map((id) => ({ room_id: id, ...periodFields }));
    const { error: bulkError } = await admin.from("room_rate_periods").insert(rows);
    if (bulkError) return NextResponse.json({ error: "Failed to create rate periods" }, { status: 500 });
    return NextResponse.json({ created: siblingIds.length }, { status: 201 });
  }

  const { data, error } = await admin
    .from("room_rate_periods")
    .insert({ room_id: roomId, ...periodFields })
    .select("id, name, start_date, end_date, nightly_price, weekend_price, recurring_yearly")
    .single();

  if (error) return NextResponse.json({ error: "Failed to create rate period" }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: roomId } = await params;
  if (!(await assertRoomOwnership(roomId, auth.user.id))) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const periodId = req.nextUrl.searchParams.get("periodId");
  if (!periodId) return NextResponse.json({ error: "Missing periodId" }, { status: 400 });

  const body = await req.json();
  const parsed = periodSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid" }, { status: 400 });
  }

  if (parsed.data.start_date && parsed.data.end_date && parsed.data.start_date > parsed.data.end_date) {
    return NextResponse.json({ error: "start_date must be ≤ end_date" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("room_rate_periods")
    .update(parsed.data)
    .eq("id", periodId)
    .eq("room_id", roomId)
    .select("id, name, start_date, end_date, nightly_price, weekend_price, recurring_yearly")
    .single();

  if (error) return NextResponse.json({ error: "Failed to update rate period" }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: roomId } = await params;
  if (!(await assertRoomOwnership(roomId, auth.user.id))) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const periodId = req.nextUrl.searchParams.get("periodId");
  if (!periodId) return NextResponse.json({ error: "Missing periodId" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin
    .from("room_rate_periods")
    .delete()
    .eq("id", periodId)
    .eq("room_id", roomId);

  if (error) return NextResponse.json({ error: "Failed to delete rate period" }, { status: 500 });
  return NextResponse.json({ success: true });
}
