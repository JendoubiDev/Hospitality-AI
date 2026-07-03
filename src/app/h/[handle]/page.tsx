// D-9 (audit): the public host hub was force-dynamic (fully re-rendered every
// anonymous hit) and ran loadHubData in BOTH generateMetadata and the page (~6
// admin queries per hit). It's a public, session-free, rarely-changing page →
// serve it via ISR (revalidate every 5 min) and dedup the per-request loader
// with React cache() (metadata + page share one result → 3 queries).
export const revalidate = 300;

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { HostHub } from "./HostHub";
import { HostNoListings } from "./HostNoListings";
import type { Metadata } from "next";

// Server component for the host hub. Behavior:
// - Unknown handle              → 404
// - Handle exists, 0 properties → 404
// - Handle exists, 1 property   → redirect to /book/<id>
// - Handle exists, 2+ properties → render the grid
// - Handle owns properties but none are listable yet → empty-state page
//
// Aggregation logic is duplicated from /api/host/[handle] for SSR speed —
// we pass the same shape the client component expects, no extra fetch.

import type { BookingCurrency } from "@/lib/currency";

type PropertyCardData = {
  id: string;
  name: string;
  address: string | null;
  heroPhoto: string | null;
  minPricePerNight: number | null;
  maxGuests: number;
  bedrooms: number;
  bookable: boolean;
  currency?: BookingCurrency;
};

const loadHubData = cache(async (handle: string): Promise<{
  handle: string;
  properties: PropertyCardData[];
} | null> => {
  const admin = createAdminClient();

  const { data: profile } = await admin
    .from("host_profiles")
    .select("user_id, handle")
    .eq("handle", handle.toLowerCase())
    .maybeSingle();
  if (!profile) return null;

  const { data: properties } = await admin
    .from("properties")
    .select(
      `id, name, address, photos, currency,
       connect_account:stripe_connect_accounts(charges_enabled)`,
    )
    .eq("owner_user_id", profile.user_id)
    .order("created_at", { ascending: true });

  const propertyIds = (properties ?? []).map((p) => p.id);
  if (propertyIds.length === 0) {
    return null;
  }

  const { data: rooms } = await admin
    .from("rooms")
    .select("property_id, price, max_guests, bedrooms, photos, active, unit_kind")
    .in("property_id", propertyIds)
    .eq("active", true);

  type ConnectAccountRel =
    | { charges_enabled: boolean | null }
    | { charges_enabled: boolean | null }[]
    | null;

  const cards: PropertyCardData[] = [];
  for (const p of properties ?? []) {
    const propertyRooms = (rooms ?? []).filter((r) => r.property_id === p.id);
    if (propertyRooms.length === 0) continue;

    const connectAccountRel = (p as { connect_account?: ConnectAccountRel })
      .connect_account;
    const connectAccount = Array.isArray(connectAccountRel)
      ? connectAccountRel[0]
      : connectAccountRel;

    // #235 — hide non-onboarded properties from the public hub. A property
    // is considered published when:
    //   1) at least one active room exists (already enforced above), AND
    //   2) the host's Stripe Connect account has charges_enabled=true.
    // This is the "lighter fix" agreed in the issue; a proper `published`
    // column is a follow-up if hosts need to delist a fully-onboarded property.
    const chargesEnabled = connectAccount?.charges_enabled === true;
    if (!chargesEnabled) continue;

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

    cards.push({
      id: p.id,
      name: p.name,
      address: p.address,
      heroPhoto,
      minPricePerNight,
      maxGuests,
      bedrooms,
      bookable: Boolean(connectAccount?.charges_enabled),
      currency: ((p as { currency?: string | null }).currency as BookingCurrency) || "EUR",
    });
  }

  return { handle: profile.handle, properties: cards };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const data = await loadHubData(handle);
  if (!data) return { title: "Bedly" };
  const ogPhoto = data.properties.find((p) => p.heroPhoto)?.heroPhoto;
  return {
    title: `@${data.handle} · Bedly`,
    description: data.properties.length > 0
      ? `${data.properties.length} properties available to book`
      : "Coming soon on Bedly",
    alternates: { canonical: `https://bedly.io/h/${data.handle}` },
    openGraph: {
      title: `@${data.handle} · Bedly`,
      url: `https://bedly.io/h/${data.handle}`,
      images: ogPhoto ? [{ url: ogPhoto }] : undefined,
    },
  };
}

export default async function HostHubPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const data = await loadHubData(handle);
  if (!data) notFound();

  if (data.properties.length === 0) {
    return <HostNoListings handle={data.handle} />;
  }

  if (data.properties.length === 1) {
    redirect(`/book/${data.properties[0].id}`);
  }

  return <HostHub handle={data.handle} properties={data.properties} />;
}
