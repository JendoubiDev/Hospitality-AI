import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { resend } from "@/lib/email/resend";
import { setupSchemaV3 } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";
import { escapeHtml } from "@/lib/utils/html-escape";
import { notifySlack } from "@/lib/slack";
import { rateLimit } from "@/lib/rate-limit";
import { ensureHostHandle } from "@/lib/host-handle/generate";
import { PLAN_LIMITS, type Plan } from "@/lib/plans/config";
import { deriveAccountCountry } from "@/lib/stripe/connect";
import { formatMoney, type BookingCurrency } from "@/lib/currency";
import { syncAfterMutation } from "@/lib/billing/sync-after-mutation";

function toPositiveNumber(v: unknown, field: string, opts: { min?: number } = {}): number {
  const n = typeof v === "number" ? v : Number(v);
  const min = opts.min ?? 0;
  if (!Number.isFinite(n) || n <= min) {
    throw new Error(`Invalid ${field}`);
  }
  return n;
}

// Normalise each unit entry into one insert-ready row.
// unit-kind rows carry bedrooms/bathrooms; room-kind rows leave them NULL.
type RoomInsert = {
  name: string;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  unit_kind: "room" | "unit";
  amenities: string[];
  description: string | null;
  photos: string[];
};

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true });
    if (auth.error) return auth.error;
    const { user } = auth;

    // Rate-limit by user.id (not IP) — NAT offices share an IP, and by the time
    // we're here the session is already verified so per-user is the right key.
    const rl = await rateLimit(`setup:${user.id}`, 3, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const body = await request.json();
    const parsed = setupSchemaV3.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { propertyName, address, description, hostPhone, propertyType, extras } = parsed.data;
    const email = user.email!;
    const supabase = createAdminClient();

    // Per-plan property cap + plan inheritance for additional properties.
    // One query: the user's owned properties, oldest first. The plan lives on
    // settings.plan of the first (oldest) property — Stripe billing keeps every
    // owned property's plan in sync, so the oldest is a faithful source.
    //   - cap is single-sourced from PLAN_LIMITS[plan].maxProperties
    //   - a Business host adding their Nth property must INHERIT that plan, or
    //     the new property lands on free and gates the multi-property surface
    //     (the old POST /api/properties path inherited it; /setup must too)
    // Brand-new users (no existing property) always pass and get no plan key —
    // first signups start free exactly as before.
    const { data: ownedProps } = await supabase
      .from("properties")
      .select("settings")
      .eq("owner_user_id", user.id)
      .order("created_at", { ascending: true });

    const existingCount = ownedProps?.length ?? 0;
    const inheritedPlan: Plan | null =
      existingCount > 0
        ? (((ownedProps![0].settings as Record<string, unknown>)?.plan as Plan | undefined) ?? null)
        : null;

    if (existingCount > 0) {
      const planForCap = inheritedPlan ?? "free";
      const max = (PLAN_LIMITS[planForCap] ?? PLAN_LIMITS.free).maxProperties;
      if (existingCount >= max) {
        return NextResponse.json(
          { error: `Your plan allows up to ${max} propert${max === 1 ? "y" : "ies"}. Upgrade to add more.` },
          { status: 403 },
        );
      }
    }

    // Normalise the flat V3 units array into insert-ready rows.
    // unit-kind rows carry bedrooms/bathrooms; room-kind rows leave them NULL.
    const roomInserts: RoomInsert[] = [];
    try {
      for (const [i, u] of parsed.data.units.entries()) {
        const isUnit = u.unitKind === "unit";
        // bathrooms accepts 0 — use { min: -1 } so toPositiveNumber allows n > -1 (i.e. ≥ 0).
        const bathroomsVal = isUnit && u.bathrooms !== undefined && u.bathrooms !== ""
          ? toPositiveNumber(u.bathrooms, `units[${i}].bathrooms`, { min: -1 })
          : null;
        roomInserts.push({
          name: u.name,
          unit_kind: u.unitKind,
          type: isUnit ? "Entire place" : (u.type || "Double"),
          price: toPositiveNumber(u.price, `units[${i}].price`),
          max_guests: u.maxGuests !== undefined && u.maxGuests !== ""
            ? toPositiveNumber(u.maxGuests, `units[${i}].maxGuests`)
            : 2,
          size_sqm: u.sizeSqm !== undefined && u.sizeSqm !== ""
            ? toPositiveNumber(u.sizeSqm, `units[${i}].sizeSqm`)
            : null,
          bedrooms: isUnit && u.bedrooms !== undefined && u.bedrooms !== ""
            ? toPositiveNumber(u.bedrooms, `units[${i}].bedrooms`)
            : null,
          bathrooms: bathroomsVal,
          amenities: (u.amenities || "").split(",").map((a) => a.trim()).filter(Boolean),
          description: u.description || null,
          photos: u.photos ?? [],
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid unit input";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    // 1. Create property linked to the current session user so RLS grants access.
    // property_type persists so Settings > Property-type editing (#21) can read
    // back what the host picked. booking_model is deprecated (mig 097) — the DB
    // default fills the column; unit semantics live on rooms.unit_kind.

    // Derive country + currency from the free-text address.
    // deriveAccountCountry falls back to "CH" for any unrecognised address —
    // only trust "CH" when the address explicitly mentions Switzerland.
    // No explicit match → store NULL so the host can confirm later in Settings.
    const derivedCountry = deriveAccountCountry(address);
    const isExplicitCH = /\b(ch|schweiz|suisse|svizzera|switzerland)\b/i.test(address);
    const country: string | null = isExplicitCH ? "CH" : derivedCountry !== "CH" ? derivedCountry : null;
    const currency: BookingCurrency = country === "CH" ? "CHF" : "EUR";

    const { data: property, error: propError } = await supabase
      .from("properties")
      .insert({
        name: propertyName,
        address,
        description,
        owner_user_id: user.id,
        property_type: propertyType,
        country,
        currency,
        // Inherit the account plan for additional properties; first signups
        // get no plan key (free) exactly as before.
        settings: { owner_user_id: user.id, hostPhone, ...(inheritedPlan ? { plan: inheritedPlan } : {}) },
      })
      .select("id")
      .single();

    if (propError || !property) {
      return dbErrorResponse(propError, "POST /api/setup create property");
    }

    // 1.5. Auto-create the host_profiles row so the host gets bedly.io/h/<handle>
    // immediately after submitting setup. Best-effort: a failure here doesn't
    // block property creation — the row can be lazy-generated later via
    // /api/host/me on first dashboard visit. mig 060's backfill covers
    // existing accounts; this covers brand-new ones.
    try {
      await ensureHostHandle(user.id, {
        email: user.email || "",
        propertyName,
      });
    } catch (handleErr) {
      console.error("[POST /api/setup] host handle creation failed (non-fatal)", handleErr);
    }

    // 2 + 3. Create rooms + extras in a cleanup block — if any insert fails or
    // any numeric coercion produces NaN/≤0, delete the orphan property so we
    // don't leave partial state (there are no Postgres transactions across
    // multiple supabase-js calls, so we roll back manually).
    const roomsSummary: { name: string; type: string; price: number }[] = [];
    const extrasSummary: { name: string; price: number }[] = [];

    try {
      for (const room of roomInserts) {
        const { error: roomErr } = await supabase.from("rooms").insert({
          property_id: property.id,
          name: room.name,
          type: room.type,
          price: room.price,
          max_guests: room.max_guests,
          size_sqm: room.size_sqm,
          bedrooms: room.bedrooms,
          bathrooms: room.bathrooms,
          unit_kind: room.unit_kind,
          amenities: room.amenities,
          description: room.description,
          photos: room.photos,
        });
        if (roomErr) { console.error("[POST /api/setup] room insert", roomErr.code, roomErr.message); throw new Error(`Failed to save room "${room.name}"`); }
        roomsSummary.push({ name: room.name, type: room.type, price: room.price });
      }

      for (const [i, extra] of extras.entries()) {
        const price = toPositiveNumber(extra.price, `extras[${i}].price`, { min: -1 });
        const { error: extraErr } = await supabase.from("extras").insert({
          property_id: property.id,
          name: extra.name,
          price,
          unit: extra.unit,
          icon: extra.icon || "🎁",
        });
        if (extraErr) { console.error("[POST /api/setup] extra insert", extraErr.code, extraErr.message); throw new Error(`Failed to save extra "${extra.name}"`); }
        extrasSummary.push({ name: extra.name, price });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Setup failed";
      console.error("[api/setup] rolling back property", property.id, msg);
      await supabase.from("rooms").delete().eq("property_id", property.id);
      await supabase.from("extras").delete().eq("property_id", property.id);
      await supabase.from("properties").delete().eq("id", property.id);
      const status = msg.startsWith("Invalid ") ? 400 : 500;
      return NextResponse.json({ error: msg }, { status });
    }

    await syncAfterMutation(user.id);

    // 4. "Property is live" confirmation email. The user already has credentials
    // from /api/auth/signup, so no password is included here — just the summary
    // and the booking link they can share.
    let emailSent = false;
    if (resend) {
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

      const roomsHtml = roomsSummary.map(r =>
        `<tr><td style="padding:6px 0;color:#222;">${escapeHtml(r.name)}</td><td style="padding:6px 0;color:#888;">${escapeHtml(r.type)}</td><td style="padding:6px 0;color:#222;text-align:right;font-weight:600;">${formatMoney(r.price, currency)}/night</td></tr>`
      ).join("");

      const extrasHtml = extrasSummary.length > 0
        ? `<div style="margin-top:16px;">
            <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Extras</p>
            ${extrasSummary.map(e => `<p style="margin:0;font-size:14px;color:#222;">${escapeHtml(e.name)} — ${formatMoney(e.price, currency)}</p>`).join("")}
          </div>`
        : "";

      try {
        await resend.emails.send({
          from: "Bedly <onboarding@bedly.io>",
          to: email,
          subject: `${propertyName} is live on Bedly 🎉`,
          html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f5f0e8;font-family:'DM Sans',system-ui,sans-serif;">
  <div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">

    <div style="background:hsl(349,100%,44%);padding:32px;text-align:center;">
      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700;">You&apos;re live! 🎉</h1>
      <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">${escapeHtml(propertyName)} is ready to accept bookings</p>
    </div>

    <div style="padding:32px;">
      <p style="margin:0 0 24px;font-size:15px;color:#555;line-height:1.6;">
        Your property is set up and your booking page is live. Share the link below with your guests, or add it to Instagram, WhatsApp, or a QR code.
      </p>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Your booking link</p>
        <a href="${baseUrl}/book/${property.id}" style="word-break:break-all;font-size:14px;color:hsl(349,100%,44%);text-decoration:underline;">${baseUrl}/book/${property.id}</a>
      </div>

      <div style="background:#f8f6f3;border-radius:12px;padding:20px;margin:0 0 24px;">
        <p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Your property</p>
        <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:#222;">${escapeHtml(propertyName)}</p>
        <p style="margin:0;font-size:14px;color:#888;">${roomInserts.length} unit${roomInserts.length !== 1 ? "s" : ""} · ${extras.length} extra${extras.length !== 1 ? "s" : ""}</p>

        <div style="margin-top:16px;">
          <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:1px;">Rooms</p>
          <table style="width:100%;font-size:14px;">${roomsHtml}</table>
        </div>

        ${extrasHtml}
      </div>

      <div style="text-align:center;margin:0 0 16px;">
        <a href="${baseUrl}/manager/home" style="display:inline-block;background:hsl(349,100%,44%);color:#fff;font-size:15px;font-weight:600;padding:14px 32px;border-radius:999px;text-decoration:none;">
          Open Dashboard
        </a>
      </div>
    </div>

    <div style="border-top:1px solid #f0ebe3;padding:20px 32px;text-align:center;">
      <p style="margin:0;font-size:12px;color:#bbb;">Powered by Bedly</p>
    </div>
  </div>
</body>
</html>`.trim(),
        });
        emailSent = true;
      } catch (err) {
        console.error("[api/setup] confirmation email failed:", err);
      }
    }

    notifySlack(`Property live: ${propertyName} (${email})`, "signup");

    const res = NextResponse.json({ success: true, propertyId: property.id, emailSent });
    // Skip the properties-count query on next middleware pass.
    res.cookies.set("bedly_has_prop", "1", {
      httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    console.error("[api/setup POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
