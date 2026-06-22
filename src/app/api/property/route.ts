import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { updatePropertySchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";
import { validateTiers } from "@/lib/types/late-checkin";
import { hasCompleteAlloggiatiCreds } from "@/lib/checkin/compliance-gate";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const propertyId = await getPropertyId();
    const { data, error } = await supabase
      .from("properties")
      .select("*")
      .eq("id", propertyId)
      .single();

    if (error) return dbErrorResponse(error, "property");

    // Strip Italian State Police web-service credentials — never expose plaintext
    // secrets to the frontend (H-8). Return boolean indicators instead so the
    // Settings UI can show "Verified" / "Not configured" without holding the creds.
    // NOTE: alloggiati_ws_key is a SECRET (host-generated "Chiave Web Service",
    // feeds GenerateToken) — strip it alongside the passwords.
    const {
      alloggiati_ws_password,
      alloggiati_ws_key,
      ros1000_ws_password,
      ...safeData
    } = data as Record<string, unknown>;
    return NextResponse.json({
      ...safeData,
      // alloggiati needs both password AND ws_key configured to authenticate.
      alloggiati_configured: !!alloggiati_ws_password && !!alloggiati_ws_key,
      ros1000_configured: !!ros1000_ws_password,
    });
  } catch (err) {
    console.error("[api/property GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { supabase } = auth;
    const body = await request.json();
    const parsed = updatePropertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const propertyId = await getPropertyId();

    // #171 — Validate late check-in tiers if provided
    if (parsed.data.late_checkin_tiers && parsed.data.late_checkin_tiers.length > 0) {
      const tierError = validateTiers(parsed.data.late_checkin_tiers);
      if (tierError) {
        return NextResponse.json({ error: `Late check-in tiers: ${tierError}` }, { status: 400 });
      }
    }

    // Only update each column when the key is present; undefined means
    // "not sent". Without the `settings` guard, a partial PUT (e.g.
    // just `name`) would write `settings: undefined` and wipe the
    // existing column — surfaced during the #200 review when
    // propertySettingsSchema went from `z.record()` to `.optional()`.
    const updatePayload: Record<string, unknown> = {
      name: parsed.data.name,
      address: parsed.data.address,
      description: parsed.data.description,
    };
    if ("settings" in parsed.data) {
      // Merge with the existing settings JSONB instead of replacing it.
      // Without the merge, fields the client form doesn't know about
      // (most notably `plan` injected by gift-code redemption) get
      // silently nuked the next time the host saves any settings.
      // Surfaced in #229 — Giuseppe redeemed PILOT2026, then editing
      // his property settings reverted his Business plan to free.
      const { data: current } = await supabase
        .from("properties")
        .select("settings")
        .eq("id", propertyId)
        .single();
      const currentSettings = (current?.settings ?? {}) as Record<string, unknown>;
      updatePayload.settings = {
        ...currentSettings,
        ...parsed.data.settings,
      };
    }
    if ("late_checkin_tiers" in parsed.data) {
      updatePayload.late_checkin_tiers = parsed.data.late_checkin_tiers ?? null;
    }
    // #PR6 Automated check-in top-level columns (migration 073)
    if ("checkin_type" in parsed.data) {
      updatePayload.checkin_type = parsed.data.checkin_type;
    }
    // access_info intentionally omitted: single-writer is POST /api/manager/property-access-codes
    // Migration 075 — per-property booking window cap.
    if ("max_booking_window_days" in parsed.data) {
      updatePayload.max_booking_window_days = parsed.data.max_booking_window_days;
    }
    if ("alloggiati_ws_user" in parsed.data) {
      updatePayload.alloggiati_ws_user = parsed.data.alloggiati_ws_user ?? null;
    }
    if ("alloggiati_ws_password" in parsed.data && parsed.data.alloggiati_ws_password) {
      updatePayload.alloggiati_ws_password = parsed.data.alloggiati_ws_password;
    }
    if ("alloggiati_ws_key" in parsed.data) {
      updatePayload.alloggiati_ws_key = parsed.data.alloggiati_ws_key ?? null;
    }
    // Migration 098 — Questura registration mode. 'auto' is only valid when
    // the effective (incoming ∪ stored) Alloggiati credentials are complete:
    // the gate would otherwise silently never fire.
    if ("compliance_mode" in parsed.data && parsed.data.compliance_mode) {
      if (parsed.data.compliance_mode === "auto") {
        const { data: current } = await supabase
          .from("properties")
          .select("alloggiati_ws_user, alloggiati_ws_password, alloggiati_ws_key")
          .eq("id", propertyId)
          .single();
        const effective = {
          alloggiati_ws_user: "alloggiati_ws_user" in parsed.data
            ? parsed.data.alloggiati_ws_user
            : current?.alloggiati_ws_user,
          // password is never echoed to the client; an empty incoming value means "keep existing"
          alloggiati_ws_password: parsed.data.alloggiati_ws_password || current?.alloggiati_ws_password,
          alloggiati_ws_key: "alloggiati_ws_key" in parsed.data
            ? parsed.data.alloggiati_ws_key
            : current?.alloggiati_ws_key,
        };
        if (!hasCompleteAlloggiatiCreds(effective)) {
          return NextResponse.json(
            { error: "Alloggiati Web credentials (username, password, WS key) are required for automatic registration" },
            { status: 400 },
          );
        }
      }
      updatePayload.compliance_mode = parsed.data.compliance_mode;
    }
    // ROS 1000 credentials (migration 079)
    if ("ros1000_ws_user" in parsed.data) {
      updatePayload.ros1000_ws_user = parsed.data.ros1000_ws_user ?? null;
    }
    if ("ros1000_ws_password" in parsed.data && parsed.data.ros1000_ws_password) {
      updatePayload.ros1000_ws_password = parsed.data.ros1000_ws_password;
    }
    if ("ros1000_structure_code" in parsed.data) {
      updatePayload.ros1000_structure_code = parsed.data.ros1000_structure_code ?? null;
    }
    if ("region_code" in parsed.data) {
      updatePayload.region_code = parsed.data.region_code ?? null;
    }
    if ("country" in parsed.data) {
      updatePayload.country = parsed.data.country ? String(parsed.data.country).toUpperCase().slice(0, 2) : null;
    }
    if ("currency" in parsed.data && parsed.data.currency) {
      updatePayload.currency = parsed.data.currency;
    }

    const { data, error } = await supabase
      .from("properties")
      .update(updatePayload)
      .eq("id", propertyId)
      .select()
      .single();

    if (error) return dbErrorResponse(error, "property");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/property PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
