import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const { id: propertyId } = await params;
    const admin = createAdminClient();

    const { data: property, error: propErr } = await admin
      .from("properties")
      .select("id, owner_user_id")
      .eq("id", propertyId)
      .maybeSingle();
    if (propErr) return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    if (!property) return NextResponse.json({ error: "Property not found" }, { status: 404 });
    if (property.owner_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { error: updateErr } = await admin
      .from("properties")
      .update({ stripe_connect_account_id: null })
      .eq("id", propertyId);
    if (updateErr) return NextResponse.json({ error: "Internal server error" }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/stripe/connect/properties/[id]/detach POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
