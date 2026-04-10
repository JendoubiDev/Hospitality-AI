import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .limit(1)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const body = await request.json();

  // Get user's property (RLS filters)
  const { data: prop } = await supabase.from("properties").select("id").limit(1).single();
  if (!prop) return NextResponse.json({ error: "Property not found" }, { status: 404 });

  const { data, error } = await supabase
    .from("properties")
    .update({
      name: body.name,
      address: body.address,
      description: body.description,
      settings: body.settings,
    })
    .eq("id", prop.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
