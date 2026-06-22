import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Public hub endpoint. Resolves <handle> → owner user_id → owned active
// properties, returning the minimal sanitized shape the hub page needs.
//
// No emails, no internal IDs beyond the property UUID (which is also in
// /book/<id> URLs already public). Anyone can hit this — same exposure
// surface as the booking widget itself.

type PropertyCard = {
  id: string;
  name: string;
  address: string | null;
  heroPhoto: string | null;
  minPricePerNight: number | null;
  maxGuests: number;
  bedrooms: number;
  bookable: boolean; // false when the property's Connect account has charges_enabled = false → "Soon" UI
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ handle: string }> }
) {
  const { handle } = await context.params;
  if (!handle) return NextResponse.json({ error: "Missing handle" }, { status: 400 });

  const admin = createAdminClient();

  // 1) Resolve handle to owner via host_profiles
  const { data: profile, error: profileErr } = await admin
    .from("host_profiles")
    .select("user_id, handle")
    .eq("handle", handle.toLowerCase())
    .maybeSingle();

  if (profileErr) {
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // 2) Load owned properties + their rooms in two queries.
  // T16 host-account refactor: bookable signal comes from the FK-joined
  // stripe_connect_accounts row, not the deprecated properties.stripe_charges_enabled.
  const { data: properties, error: propsErr } = await admin
    .from("properties")
    .select(
      `id, name, address, photos,
       connect_account:stripe_connect_accounts(charges_enabled)`,
    )
    .eq("owner_user_id", profile.user_id)
    .order("created_at", { ascending: true });
  if (propsErr) {
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }

  // Supabase JS returns FK-joined rows as either a single object or an
  // array depending on cardinality inference — guard for both.
  type ConnectAccountRel =
    | { charges_enabled: boolean | null }
    | { charges_enabled: boolean | null }[]
    | null;

  const propertyIds = (properties ?? []).map((p) => p.id);
  if (propertyIds.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: rooms, error: roomsErr } = await admin
    .from("rooms")
    .select("property_id, price, max_guests, bedrooms, photos, active, unit_kind")
    .in("property_id", propertyIds)
    .eq("active", true);
  if (roomsErr) {
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }

  // 3) Aggregate per property. Hub shows a property only if it has at
  // least one active room — newly-created skeletons don't pollute the grid.
  const cards: PropertyCard[] = [];
  for (const p of properties ?? []) {
    const propertyRooms = (rooms ?? []).filter((r) => r.property_id === p.id);
    if (propertyRooms.length === 0) continue;

    const heroPhoto =
      (p.photos as string[] | null)?.[0] ??
      propertyRooms.find((r) => Array.isArray(r.photos) && r.photos.length > 0)?.photos[0] ??
      null;

    const minPricePerNight = propertyRooms.reduce<number | null>(
      (min, r) => (typeof r.price === "number" && (min == null || r.price < min) ? r.price : min),
      null,
    );

    // Aggregation from unit data (spec 2026-06-05): every row is independently
    // bookable, so capacity is additive. A plain room counts as 1 bedroom; a
    // self-contained unit contributes its own bedroom count.
    const maxGuests = propertyRooms.reduce((sum, r) => sum + (r.max_guests ?? 0), 0);
    const bedrooms = propertyRooms.reduce(
      (sum, r) => sum + (r.unit_kind === "unit" ? (r.bedrooms ?? 1) : 1),
      0,
    );

    const connectAccountRel = (p as { connect_account?: ConnectAccountRel })
      .connect_account;
    const connectAccount = Array.isArray(connectAccountRel)
      ? connectAccountRel[0]
      : connectAccountRel;

    cards.push({
      id: p.id,
      name: p.name,
      address: p.address,
      heroPhoto,
      minPricePerNight,
      maxGuests,
      bedrooms,
      bookable: Boolean(connectAccount?.charges_enabled),
    });
  }

  return NextResponse.json({
    host: { handle: profile.handle },
    properties: cards,
  });
}
