import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const body = await request.json();
    const code = body.code?.trim().toUpperCase();

    if (code !== "PILOT2026") {
      return NextResponse.json({ error: "Invalid or expired gift code" }, { status: 400 });
    }

    const { supabase, user } = auth;
    const admin = createAdminClient();

    // Update all properties for this user
    await admin.from("properties").update({ plan: "business" }).eq("owner_user_id", user.id);
    
    // Attempt to update settings via rpc
    const { error: rpcErr } = await admin.rpc("jsonb_merge_settings", { 
      p_owner_id: user.id, 
      p_settings: { plan: "business" } 
    });
    
    if (rpcErr) {
      console.error("[gift code] jsonb_merge_settings error:", rpcErr);
    }

    return NextResponse.json({ success: true, plan: "business" });
  } catch (err) {
    console.error("[api/billing/gift POST]", err);
    return NextResponse.json({ error: "Failed to apply gift code" }, { status: 500 });
  }
}
