import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const { data, error } = await supabase
    .from("reviews")
    .select("*, guests(name, email), bookings(booking_ref, check_in, check_out, rooms(name))")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || []);
}
