import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId, getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createExtraSchema, updateExtraSchema, deleteExtraSchema } from "@/lib/validations";
import { requireLimit } from "@/lib/plans/server";
import { dbErrorResponse } from "@/lib/api-error";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    // Plan limit: maxExtras
    const limitGate = await requireLimit("extras");
    if (limitGate) return limitGate;

    const body = await request.json();
    const parsed = createExtraSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const propertyId = await getPropertyId();
    const { data, error } = await supabase
      .from("extras")
      .insert({
        property_id: propertyId,
        name: parsed.data.name,
        price: parsed.data.price,
        unit: parsed.data.unit,
        icon: parsed.data.icon || null,
        active: true,
      })
      .select()
      .single();

    if (error) return dbErrorResponse(error, "extras/manage");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/extras/manage POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const body = await request.json();
    const parsed = updateExtraSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { id, ...updates } = parsed.data;

    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { data, error } = await supabase
      .from("extras")
      .update(updates)
      .eq("id", id)
      .in("property_id", ownedIds)
      .select()
      .single();

    if (error) return dbErrorResponse(error, "extras/manage");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/extras/manage PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const body = await request.json();
    const parsed = deleteExtraSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { error } = await supabase.from("extras").delete().eq("id", parsed.data.id).in("property_id", ownedIds);

    if (error) return dbErrorResponse(error, "extras/manage");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/extras/manage DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
