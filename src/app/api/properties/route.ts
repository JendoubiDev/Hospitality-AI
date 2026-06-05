import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { requireFeature } from "@/lib/plans/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { requireLimit } from "@/lib/plans/server";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(100),
  address: z.string().max(300).optional(),
  description: z.string().max(2000).optional(),
});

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
      .select("id, name, address, description, settings, created_at, stripe_connect_account_id, property_type")
      .eq("owner_user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) throw error;
    return NextResponse.json(data ?? []);
  } catch (err) {
    console.error("[api/properties GET]", err);
    return NextResponse.json({ error: "Failed to fetch properties" }, { status: 500 });
  }
}

/** POST /api/properties — create an additional property */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const gate = await requireFeature("multi_property");
    if (gate) return gate;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Check properties limit via existing plan limit system
    const propertyId = await getPropertyId();
    const limitGate = await requireLimit("rooms"); // reuse existing limit infra
    // We use a dedicated check instead:
    const admin = createAdminClient();
    const { data: existingProp } = await admin
      .from("properties")
      .select("settings")
      .eq("id", propertyId)
      .single();

    const plan = ((existingProp?.settings as Record<string, unknown>)?.plan as string) ?? "free";

    const maxProperties: Record<string, number> = { free: 1, pro: 1, business: 3, enterprise: Infinity };
    const max = maxProperties[plan] ?? 1;

    const { count } = await admin
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("owner_user_id", user.id);

    if ((count ?? 0) >= max) {
      return NextResponse.json(
        { error: `Your plan allows up to ${max} propert${max === 1 ? "y" : "ies"}. Upgrade to add more.` },
        { status: 429 }
      );
    }

    void limitGate; // consumed

    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const { data: newProp, error } = await admin
      .from("properties")
      .insert({
        ...parsed.data,
        owner_user_id: user.id,
        plan,
        settings: { owner_user_id: user.id, plan },
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(newProp, { status: 201 });
  } catch (err) {
    console.error("[api/properties POST]", err);
    return NextResponse.json({ error: "Failed to create property" }, { status: 500 });
  }
}
