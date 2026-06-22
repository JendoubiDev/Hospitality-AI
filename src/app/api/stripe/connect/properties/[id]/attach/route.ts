import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { attachConnectAccountSchema } from "@/lib/validations";
import { requireAccountOwnership } from "@/lib/stripe/connect-accounts";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const { id: propertyId } = await params;
    const parsed = attachConnectAccountSchema.safeParse(
      await request.json().catch(() => ({}))
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { accountId } = parsed.data;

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

    const ownership = await requireAccountOwnership(admin, accountId, user.id);
    if (!ownership.ok) {
      const status =
        ownership.code === "not_found" ? 404
        : ownership.code === "soft_deleted" ? 422
        : 403;
      return NextResponse.json({ error: ownership.code }, { status });
    }

    const { error: updateErr } = await admin
      .from("properties")
      .update({ stripe_connect_account_id: ownership.account.id })
      .eq("id", propertyId);
    if (updateErr) return NextResponse.json({ error: "Internal server error" }, { status: 500 });

    return NextResponse.json({ ok: true, accountId: ownership.account.id });
  } catch (err) {
    console.error("[api/stripe/connect/properties/[id]/attach POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
