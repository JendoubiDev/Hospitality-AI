import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

type OwnedProperty = {
  id: string;
  settings: Record<string, unknown> | null;
};

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const body = await request.json();
    const code = body.code?.trim().toUpperCase();

    if (code !== "PILOT2026") {
      return NextResponse.json({ error: "Invalid or expired gift code" }, { status: 400 });
    }

    const { user } = auth;
    const admin = createAdminClient();

    const { data: properties, error: lookupErr } = await admin
      .from("properties")
      .select("id, settings")
      .eq("owner_user_id", user.id)
      .returns<OwnedProperty[]>();

    if (lookupErr) throw lookupErr;

    if (!properties?.length) {
      return NextResponse.json({ error: "No owned properties found" }, { status: 404 });
    }

    const updates = await Promise.all(
      properties.map((property) =>
        admin
          .from("properties")
          .update({
            plan: "business",
            settings: { ...(property.settings ?? {}), plan: "business" },
          })
          .eq("id", property.id)
          .eq("owner_user_id", user.id)
      )
    );

    const updateErr = updates.find((result) => result.error)?.error;
    if (updateErr) throw updateErr;

    return NextResponse.json({
      success: true,
      plan: "business",
      upgradedProperties: properties.length,
    });
  } catch (err) {
    console.error("[api/billing/gift POST]", err);
    return NextResponse.json({ error: "Failed to apply gift code" }, { status: 500 });
  }
}
