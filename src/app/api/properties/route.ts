import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

/** GET /api/properties — list all properties owned by the current user.
 *  NOTE: no multi_property gate here — listing your own properties is not a
 *  multi-property privilege. RoomForm needs property_type to derive the
 *  unit-kind default on every plan, even for single-property hosts. */
export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const { supabase } = auth;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("properties")
      .select("id, name, address, description, settings, created_at, stripe_connect_account_id, property_type, currency")
      .eq("owner_user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) throw error;
    return NextResponse.json(data ?? []);
  } catch (err) {
    console.error("[api/properties GET]", err);
    return NextResponse.json({ error: "Failed to fetch properties" }, { status: 500 });
  }
}

