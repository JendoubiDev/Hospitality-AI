import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const { data, error } = await supabase
    .from("ical_blocks")
    .select("id, room_id, summary, check_in, check_out, channel")
    .order("check_in");

  if (error) return NextResponse.json([], { status: 500 });
  return NextResponse.json(data || []);
}
