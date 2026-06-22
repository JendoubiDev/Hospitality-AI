import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { updatePropertyTypeSchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";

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
    const { propertyType } = parsed.data;

    const admin = createAdminClient();

    // Ownership check. Only the property owner can change type —
    // team-members must not be able to reshape the booking surface under the
    // owner's feet. Team access lives via team_members, which we intentionally
    // don't consult here.
    const { data: property, error: fetchErr } = await admin
      .from("properties")
      .select("id, owner_user_id, property_type")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) return dbErrorResponse(fetchErr, "PATCH /api/properties/[id] fetch");
    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }
    if (property.owner_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Property type is a display category + default unit kind for new units.
    // No structural impact — no booking guard needed (spec 2026-06-05).
    const { data: updated, error: updateErr } = await admin
      .from("properties")
      .update({ property_type: propertyType })
      .eq("id", id)
      .select("id, property_type")
      .single();
    if (updateErr) return dbErrorResponse(updateErr, "PATCH /api/properties/[id] update");

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[api/properties/[id] PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
