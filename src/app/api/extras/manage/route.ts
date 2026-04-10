import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyId } from "@/lib/supabase/get-property-id";

export async function POST(request: NextRequest) {
  const supabase = createAdminClient();
  const propertyId = await getPropertyId();
  const body = await request.json();

  const { data, error } = await supabase
    .from("extras")
    .insert({
      property_id: propertyId,
      name: body.name,
      price: body.price,
      unit: body.unit,
      icon: body.icon || null,
      active: true,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PUT(request: NextRequest) {
  const supabase = createAdminClient();
  const body = await request.json();
  const { id, ...updates } = body;

  const { data, error } = await supabase
    .from("extras")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(request: NextRequest) {
  const supabase = createAdminClient();
  const { id } = await request.json();

  const { error } = await supabase.from("extras").delete().eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
