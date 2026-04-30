import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { dbErrorResponse } from "@/lib/api-error";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const bookingId = request.nextUrl.searchParams.get("booking_id");
  if (!bookingId) return NextResponse.json({ error: "Missing booking_id" }, { status: 400 });

  const { data, error } = await supabase
    .from("payments")
    .select("id, amount, kind, status, due_at, attempt_count, failure_reason, created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });

  if (error) return dbErrorResponse(error, "bookings/payments");

  return NextResponse.json({ payments: data || [] });
}
