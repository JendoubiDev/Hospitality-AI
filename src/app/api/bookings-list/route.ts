import { NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";

export async function GET() {
  const supabase = await createApiClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("*, rooms(name, emoji, type), guests(name, email, phone)")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json([], { status: 500 });
  return NextResponse.json(data);
}
