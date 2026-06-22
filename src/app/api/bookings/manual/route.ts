import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { manualBookingSchema } from "@/lib/validations";
import { dbErrorResponse } from "@/lib/api-error";
import { readPolicy } from "@/lib/cancellation-policy";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { user } = auth;

  const body = await request.json().catch(() => ({}));

  // Friendlier error for the most common FE mistake (submit without picking a
  // room) before Zod turns it into "Invalid UUID". Everything else falls
  // through to the schema's message.
  if (typeof body === "object" && body !== null && "room_id" in body) {
    const rid = (body as { room_id: unknown }).room_id;
    if (typeof rid !== "string" || rid === "" || !UUID_RE.test(rid)) {
      return NextResponse.json({ error: "Please select a room" }, { status: 400 });
    }
  }

  const parsed = manualBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const { guest_name, guest_email, guest_phone, room_id, check_in, check_out, channel, total, adults, children, extras } = parsed.data;

  // Admin client bypasses RLS. RLS on `guests` rejects inserts from the
  // authenticated role, so the old user-scoped client surfaced as a generic
  // "Failed to create guest" 500 on every fresh account. We compensate by
  // gating on ownership: the caller must own (or be a team member of) the
  // property that the room belongs to, and the room must belong to that
  // property.
  const admin = createAdminClient();

  // Multi-property safe: caller may own/collaborate on multiple properties;
  // accept a manual booking on any room belonging to one of them.
  const ownedIds = await getOwnedPropertyIds(user.id);
  if (ownedIds.length === 0) {
    return NextResponse.json({ error: "No property associated with this account" }, { status: 403 });
  }

  const { data: room, error: roomErr } = await admin
    .from("rooms")
    .select("property_id, max_guests")
    .eq("id", room_id)
    .maybeSingle();
  if (roomErr) return dbErrorResponse(roomErr, "POST /api/bookings/manual room lookup");
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }
  if (!room.property_id || !ownedIds.includes(room.property_id as string)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // Snapshot uses the room's actual property, not the cookie-active one.
  const callerPropertyId = room.property_id as string;

  // #309 — data integrity: every attached extra must belong to this room's
  // property. Keeps a tampered/stale client from persisting cross-property or
  // orphan extra references on the booking row.
  if (extras.length > 0) {
    const extraIds = extras.map((e) => e.id);
    const { data: validExtras } = await admin
      .from("extras")
      .select("id")
      .eq("property_id", callerPropertyId)
      .in("id", extraIds);
    const validIdSet = new Set((validExtras ?? []).map((e) => e.id as string));
    const unknown = extraIds.filter((id) => !validIdSet.has(id));
    if (unknown.length > 0) {
      return NextResponse.json(
        { error: "One or more extras do not belong to this property" },
        { status: 400 }
      );
    }
  }

  // #85 — server-enforce party size against the room's max_guests so a
  // tampered client can't overbook (Zod only caps each counter at 20).
  const total_guests = adults + children;
  if (room.max_guests && total_guests > room.max_guests) {
    return NextResponse.json(
      { error: `Too many guests for this room (max ${room.max_guests})` },
      { status: 400 }
    );
  }

  // Availability check before creating the guest — if the room is booked, we
  // don't want to leave a half-written guest row behind.
  const { data: overlap } = await admin
    .from("bookings")
    .select("id")
    .eq("room_id", room_id)
    .in("status", ["confirmed", "checked-in", "pending"])
    .lt("check_in", check_out)
    .gt("check_out", check_in)
    .limit(1);
  if (overlap && overlap.length > 0) {
    return NextResponse.json({ error: "Room is not available for the selected dates" }, { status: 409 });
  }

  // Upsert guest by email. Use maybeSingle() — the previous single() threw
  // PGRST116 on 0 rows even though the code tolerated it, noisy in logs.
  // #315: store/match by lowercased email so one guest is never split across
  // case variants.
  const normalizedEmail = guest_email.trim().toLowerCase();
  const { data: existingGuest, error: lookupErr } = await admin
    .from("guests")
    .select("id, visits_count")
    .eq("email", normalizedEmail)
    .maybeSingle();
  if (lookupErr) return dbErrorResponse(lookupErr, "POST /api/bookings/manual guest lookup");

  let guestId: string;
  if (existingGuest) {
    const { error: updErr } = await admin
      .from("guests")
      .update({ visits_count: (existingGuest.visits_count || 0) + 1, last_stay: check_in })
      .eq("id", existingGuest.id);
    if (updErr) return dbErrorResponse(updErr, "POST /api/bookings/manual guest update");
    guestId = existingGuest.id;
  } else {
    const { data: newGuest, error: guestError } = await admin
      .from("guests")
      .insert({
        name: guest_name,
        email: normalizedEmail,
        phone: guest_phone || null,
        language: "en",
        visits_count: 1,
        last_stay: check_in,
      })
      .select("id")
      .single();
    if (guestError || !newGuest) {
      return dbErrorResponse(guestError, "POST /api/bookings/manual guest insert");
    }
    guestId = newGuest.id;
  }

  // H-02: Use CSPRNG — Math.random() yields only ~9,000 values, enabling PII enumeration
  const ref = `CG-${randomBytes(4).toString("hex").toUpperCase()}`;

  // Snapshot the property's current cancellation policy onto the booking.
  let policySnapshot: unknown = null;
  const { data: prop } = await admin
    .from("properties")
    .select("settings")
    .eq("id", callerPropertyId)
    .maybeSingle();
  if (prop) {
    policySnapshot = readPolicy((prop.settings || {}) as Record<string, unknown>);
  }

  const { data: booking, error: bookingError } = await admin
    .from("bookings")
    .insert({
      booking_ref: ref,
      room_id,
      guest_id: guestId,
      check_in,
      check_out,
      status: "confirmed",
      total: Number(total),
      paid: 0,
      // #309: persist selected extras (validated to belong to this room's
      // property below). Empty array when none chosen — same as before.
      extras,
      channel: channel || "direct",
      cancellation_policy_snapshot: policySnapshot,
      adults,
      children,
    })
    .select()
    .single();

  if (bookingError || !booking) {
    return dbErrorResponse(bookingError, "POST /api/bookings/manual booking insert");
  }

  return NextResponse.json(booking);
}
