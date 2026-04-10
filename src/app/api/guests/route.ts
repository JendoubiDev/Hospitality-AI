import { NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";

export async function GET() {
  const supabase = await createApiClient();

  const { data, error } = await supabase
    .from("guests")
    .select("*")
    .order("last_stay", { ascending: false, nullsFirst: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || []);
}
