import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const { id } = await params;
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const propertyId = await getPropertyId();

    const { data, error } = await supabase
      .from("bookings")
      .select("*, rooms!inner(name, emoji, type, price, size_sqm, photos, property_id), guests(name, email, phone, email_verified, phone_verified, id_verified, visits_count)")
      .eq("id", id)
      .eq("rooms.property_id", propertyId)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/bookings-list/[id] GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
