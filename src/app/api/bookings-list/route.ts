import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const { data, error } = await supabase
      .from("bookings")
      .select("*, rooms(name, emoji, type), guests(name, email, phone)")
      .order("created_at", { ascending: false });

    if (error) return NextResponse.json([], { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/bookings-list GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
