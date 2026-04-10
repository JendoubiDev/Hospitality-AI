import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { bookingStatusSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const body = await request.json();
  const parsed = bookingStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const allowed: Record<string, unknown> = {};
  if (updates.status) allowed.status = updates.status;
  if (updates.check_out) allowed.check_out = updates.check_out;
  if (updates.check_in) allowed.check_in = updates.check_in;

  const { error } = await supabase.from("bookings").update(allowed).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
