import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse } from "@/lib/api-error";
import { type Plan, PLAN_LIMITS, canAddRoom, PLAN_LABELS } from "@/lib/plans/config";

const schema = z.object({
  target_property_id: z.string().uuid(),
});

/**
 * POST /api/rooms/:id/duplicate
 *
 * Copies an existing room into another property the caller owns. New row keeps
 * name, type, price, photos, amenities, description, emoji, and tiered-pricing
 * fields, but starts as `active = false` so the host can review before
 * exposing it on the booking widget.
 *
 * Validates:
 *   - source room belongs to a property the caller owns
 *   - target property belongs to the caller
 *   - target's plan room-count limit isn't already reached
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sourceRoomId } = await params;

  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const userId = auth.user.id;

    const body = await request.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid target_property_id" }, { status: 400 });
    }
    const targetPropertyId = parsed.data.target_property_id;

    const admin = createAdminClient();

    // 1. Source room exists, on a property the caller owns.
    const { data: room, error: roomErr } = await admin
      .from("rooms")
      .select("*, properties!inner(owner_user_id)")
      .eq("id", sourceRoomId)
      .single();

    if (roomErr) return dbErrorResponse(roomErr, "rooms duplicate source");

    const sourceOwner = (room as { properties: { owner_user_id: string } }).properties?.owner_user_id;
    if (sourceOwner !== userId) {
      return NextResponse.json({ error: "Not authorized for this room" }, { status: 403 });
    }

    // 2. Target property: must belong to the caller and have plan room-budget left.
    const { data: target, error: targetErr } = await admin
      .from("properties")
      .select("id, settings")
      .eq("id", targetPropertyId)
      .eq("owner_user_id", userId)
      .maybeSingle();

    if (targetErr) return dbErrorResponse(targetErr, "rooms duplicate target");
    if (!target) return NextResponse.json({ error: "Target property not found" }, { status: 404 });

    const plan = ((target.settings as Record<string, unknown>)?.plan as Plan | undefined) ?? "free";
    const limits = PLAN_LIMITS[plan];
    if (Number.isFinite(limits.maxRooms)) {
      const { count } = await admin
        .from("rooms")
        .select("id", { count: "exact", head: true })
        .eq("property_id", targetPropertyId);
      if (!canAddRoom(plan, count ?? 0)) {
        return NextResponse.json(
          {
            error: `Target property's ${PLAN_LABELS[plan]} plan only allows ${limits.maxRooms} rooms.`,
          },
          { status: 409 },
        );
      }
    }

    // 3. Insert duplicate. inactive by default — host opts in via the toggle
    //    once they've reviewed the photos/pricing for the new context.
    const r = room as Record<string, unknown>;
    const { data: created, error: insertErr } = await admin
      .from("rooms")
      .insert({
        property_id: targetPropertyId,
        name: r.name,
        type: r.type,
        price: r.price,
        max_guests: r.max_guests,
        size_sqm: r.size_sqm ?? null,
        amenities: r.amenities ?? [],
        photos: r.photos ?? [],
        description: r.description ?? null,
        emoji: r.emoji ?? "🏠",
        active: false,
        base_guests: r.base_guests ?? null,
        extra_adult_fee: r.extra_adult_fee ?? null,
        child_fee: r.child_fee ?? null,
        child_free_under_age: r.child_free_under_age ?? null,
      })
      .select()
      .single();

    if (insertErr) return dbErrorResponse(insertErr, "rooms duplicate insert");

    return NextResponse.json(created);
  } catch (err) {
    console.error("[api/rooms/duplicate]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
