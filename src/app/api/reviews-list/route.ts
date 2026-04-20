import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const propertyId = await getPropertyId();

  const { data, error } = await supabase
    .from("reviews")
    .select("*, guests(name, email), bookings!inner(booking_ref, check_in, check_out, rooms!inner(name, property_id))")
    .eq("bookings.rooms.property_id", propertyId)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Failed to load reviews" }, { status: 500 });
  return NextResponse.json(data || []);
}
