import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const { id } = await params;
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    // Multi-property fix: a host with multiple properties (or a collaborator
    // on multiple) may click into a booking that belongs to any of them, not
    // just the one currently active in the cookie. Filtering by getPropertyId()
    // returned a stale single id and surfaced "Booking not found" whenever
    // the booking sat on a sibling property.
    const ownedPropertyIds = await getOwnedPropertyIds(user.id);
    if (ownedPropertyIds.length === 0) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Admin client required: rooms RLS via get_my_property_ids() drops rows
    // when the booking sits on a non-primary property. Same reason the list
    // route uses admin (see bookings-list/route.ts comment). Ownership is
    // already enforced by the getOwnedPropertyIds() check above.
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("bookings")
      .select("*, city_tax_amount, city_tax_collect, rooms!inner(name, emoji, type, price, size_sqm, photos, property_id), guests(name, email, phone, email_verified, phone_verified, id_verified, visits_count)")
      .eq("id", id)
      .in("rooms.property_id", ownedPropertyIds)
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
