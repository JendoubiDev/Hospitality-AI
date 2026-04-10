import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const { data, error } = await supabase
    .from("bookings")
    .select("*, rooms(name, emoji, type), guests(name, email, phone)")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json([], { status: 500 });
  return NextResponse.json(data);
}
