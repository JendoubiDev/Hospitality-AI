import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";

// Accept either a UUID (set the cookie) or null (clear the cookie → scope "all").
const schema = z.object({
  property_id: z.union([z.string().uuid(), z.null()]),
});

const COOKIE = "bedly-active-property";

/**
 * POST /api/properties/switch
 * Sets the active property for the current user session.
 * Pass property_id: null to clear the cookie and restore "all properties" scope.
 * Validates that the user actually owns the target property before setting.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid property_id" }, { status: 400 });
    }

    if (parsed.data.property_id === null) {
      const response = NextResponse.json({ ok: true, property: null });
      response.cookies.set(COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 0,
        path: "/",
      });
      return response;
    }

    const admin = createAdminClient();

    // Verify user owns this property
    const { data: prop } = await admin
      .from("properties")
      .select("id, name")
      .eq("id", parsed.data.property_id)
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (!prop) return NextResponse.json({ error: "Property not found" }, { status: 404 });

    const response = NextResponse.json({ ok: true, property: prop });
    response.cookies.set(COOKIE, parsed.data.property_id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: "/",
    });
    return response;
  } catch (err) {
    console.error("[api/properties/switch POST]", err);
    return NextResponse.json({ error: "Failed to switch property" }, { status: 500 });
  }
}
