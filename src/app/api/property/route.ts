import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyId } from "@/lib/supabase/get-property-id";

export async function GET() {
  const supabase = createAdminClient();
  const propertyId = await getPropertyId();

  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .eq("id", propertyId)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PUT(request: NextRequest) {
  const supabase = createAdminClient();
  const propertyId = await getPropertyId();
  const body = await request.json();

  const { data, error } = await supabase
    .from("properties")
    .update({
      name: body.name,
      address: body.address,
      description: body.description,
      settings: body.settings,
    })
    .eq("id", propertyId)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
