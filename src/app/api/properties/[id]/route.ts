import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { updatePropertyTypeSchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";

const ACTIVE_BOOKING_STATUSES = ["pending", "confirmed", "checked-in"] as const;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const { id } = await params;
    if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid property id" }, { status: 400 });
    }

    const parsed = updatePropertyTypeSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { propertyType, bookingModel } = parsed.data;
    if (!propertyType && !bookingModel) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const admin = createAdminClient();

    // Ownership check. Only the property owner can change type/model —
    // team-members must not be able to reshape the booking surface under the
    // owner's feet. Team access lives via team_members, which we intentionally
    // don't consult here.
    const { data: property, error: fetchErr } = await admin
      .from("properties")
      .select("id, owner_user_id, property_type, booking_model")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) return dbErrorResponse(fetchErr, "PATCH /api/properties/[id] fetch");
    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }
    if (property.owner_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Booking-guard: only when booking_model actually changes. Switching
    // entire_unit ↔ room_by_room invalidates the relationship between
    // bookings.room_id and the post-switch room set, so we refuse the change
    // while any active booking exists. property_type alone is a display
    // category and has no structural impact — allow it regardless.
    if (bookingModel && bookingModel !== property.booking_model) {
      const { data: activeRows, error: bookingErr } = await admin
        .from("bookings")
        .select("id, rooms!inner(property_id)")
        .eq("rooms.property_id", id)
        .in("status", ACTIVE_BOOKING_STATUSES as unknown as string[])
        .limit(1);
      if (bookingErr) return dbErrorResponse(bookingErr, "PATCH /api/properties/[id] booking check");
      if (activeRows && activeRows.length > 0) {
        return NextResponse.json(
          {
            error:
              "Cannot change booking model while there are active bookings. Cancel or complete them first.",
          },
          { status: 409 }
        );
      }
    }

    const patch: Record<string, string> = {};
    if (propertyType) patch.property_type = propertyType;
    if (bookingModel) patch.booking_model = bookingModel;

    const { data: updated, error: updateErr } = await admin
      .from("properties")
      .update(patch)
      .eq("id", id)
      .select("id, property_type, booking_model")
      .single();
    if (updateErr) return dbErrorResponse(updateErr, "PATCH /api/properties/[id] update");

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[api/properties/[id] PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
