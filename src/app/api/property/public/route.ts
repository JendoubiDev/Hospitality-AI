import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const FALLBACK_PROPERTY_ID = "00000000-0000-0000-0000-000000000001";

export async function GET(request: NextRequest) {
  const propertyId = request.nextUrl.searchParams.get("propertyId") || FALLBACK_PROPERTY_ID;
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("properties")
    .select("name, address")
    .eq("id", propertyId)
    .single();

  if (error || !data) {
    return NextResponse.json({ name: "", address: "" });
  }

  return NextResponse.json({ name: data.name, address: data.address });
}
