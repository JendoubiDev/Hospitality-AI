import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

type OwnedProperty = {
  id: string;
  settings: Record<string, unknown> | null;
};

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true, requireOwner: true });
    if (auth.error) return auth.error;

    const rl = await rateLimit(`gift:${auth.user.id}`, 3, 60_000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
    }

    const body = await request.json();
    const code = body.code?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "Invalid or expired gift code" }, { status: 400 });
    }

    const admin = createAdminClient();

    // Validate the code against the gift_codes table (migration 070).
    const { data: giftCode } = await admin
      .from("gift_codes")
      .select("code, plan, expires_at, max_uses")
      .eq("code", code)
      .maybeSingle();

    if (!giftCode) {
      return NextResponse.json({ error: "Invalid or expired gift code" }, { status: 400 });
    }
    if (giftCode.expires_at && new Date(giftCode.expires_at as string) < new Date()) {
      return NextResponse.json({ error: "Gift code has expired" }, { status: 410 });
    }

    const { user } = auth;
    const plan = giftCode.plan as string;

    // H-3: Atomic claim via RPC — eliminates the TOCTOU race where two concurrent
    // requests both pass the SELECT count check. The RPC locks gift_codes FOR UPDATE
    // and inserts the redemption row in a single transaction.
    const { data: redeemResult, error: rpcErr } = await admin.rpc("redeem_gift_code", {
      p_code: code,
      p_user_id: user.id,
    });
    if (rpcErr) throw rpcErr;

    const result = redeemResult as { error?: string; success?: boolean };
    if (result.error === "already_redeemed") {
      return NextResponse.json({ error: "Code already redeemed" }, { status: 409 });
    }
    if (result.error === "limit_reached") {
      return NextResponse.json({ error: "Gift code has reached its usage limit" }, { status: 410 });
    }
    if (result.error === "not_found" || !result.success) {
      return NextResponse.json({ error: "Invalid or expired gift code" }, { status: 400 });
    }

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
            plan,
            settings: { ...(property.settings ?? {}), plan },
          })
          .eq("id", property.id)
          .eq("owner_user_id", user.id)
      )
    );

    const updateErr = updates.find((result) => result.error)?.error;
    if (updateErr) throw updateErr;

    return NextResponse.json({
      success: true,
      plan,
      upgradedProperties: properties.length,
    });
  } catch (err) {
    console.error("[api/billing/gift POST]", err);
    return NextResponse.json({ error: "Failed to apply gift code" }, { status: 500 });
  }
}
