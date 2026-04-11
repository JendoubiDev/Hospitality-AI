import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { updatePropertySchema } from "@/lib/validations";

export async function GET() {
  try {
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
  } catch (err) {
    console.error("[api/property GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const body = await request.json();
    const parsed = updatePropertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { data: prop } = await supabase.from("properties").select("id").limit(1).single();
    if (!prop) return NextResponse.json({ error: "Property not found" }, { status: 404 });

    const { data, error } = await supabase
      .from("properties")
      .update({
        name: parsed.data.name,
        address: parsed.data.address,
        description: parsed.data.description,
        settings: parsed.data.settings,
      })
      .eq("id", prop.id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/property PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
