import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const { id, ...updates } = body;
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  // Only allow updating specific fields
  const allowed: Record<string, unknown> = {};
  if (updates.status) allowed.status = updates.status;
  if (updates.check_out) allowed.check_out = updates.check_out;
  if (updates.check_in) allowed.check_in = updates.check_in;

  const { error } = await supabase.from("bookings").update(allowed).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
