import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { updatePropertySchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const propertyId = await getPropertyId();
    const { data, error } = await supabase
      .from("properties")
      .select("*")
      .eq("id", propertyId)
      .single();

    if (error) return dbErrorResponse(error, "property");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/property GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const body = await request.json();
    const parsed = updatePropertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const propertyId = await getPropertyId();

    const { data, error } = await supabase
      .from("properties")
      .update({
        name: parsed.data.name,
        address: parsed.data.address,
        description: parsed.data.description,
        settings: parsed.data.settings,
      })
      .eq("id", propertyId)
      .select()
      .single();

    if (error) return dbErrorResponse(error, "property");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/property PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
