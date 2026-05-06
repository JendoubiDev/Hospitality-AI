import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "./admin";

/**
 * Gets the property_id for the current authenticated user.
 * Used in API routes (server-side only).
 */
export interface PropertyInfo {
  id: string;
  name: string;
  address: string;
  settings: Record<string, unknown>;
  plan: string;
}

/**
 * Gets full property info (id, name, address, settings) for the current authenticated user.
 */
export async function getProperty(): Promise<PropertyInfo> {
  const id = await getPropertyId();
  const admin = createAdminClient();
  const { data } = await admin
    .from("properties")
    .select("id, name, address, settings")
    .eq("id", id)
    .single();

  const settings = (data?.settings || {}) as Record<string, unknown>;
  return {
    id: data?.id || id,
    name: data?.name || "Your Property",
    address: data?.address || "",
    settings,
    plan: (settings.plan as string) || "free",
  };
}

/**
 * Non-throwing variant for dashboard widgets (NotificationBell,
 * unread-messages polling) that poll on every page load. Returns null
 * when the user is authenticated but hasn't completed setup yet, so
 * the widget can render an empty state instead of surfacing a 500.
 * Auth errors (no session at all) still throw via the inner call.
 */
export async function tryGetPropertyId(): Promise<string | null> {
  try {
    return await getPropertyId();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Property not found")) return null;
    throw err;
  }
}

/**
 * Look up a property by one of its rooms. Used by flows that are authenticated
 * by some other means than a user session (guest widget → submitBooking where
 * the property identity is implicit in the room_id URL parameter).
 *
 * Returns the full property shape PLUS the four Stripe Connect flags so
 * callers can gate on payment-channel availability without a second query.
 */
export async function getPropertyByRoomId(roomId: string): Promise<
  (PropertyInfo & {
    stripe_charges_enabled: boolean;
    stripe_payouts_enabled: boolean;
    stripe_onboarding_status: string;
    stripe_account_id: string | null;
  }) | null
> {
  const admin = createAdminClient();
  const { data: room } = await admin
    .from("rooms")
    .select("property_id")
    .eq("id", roomId)
    .maybeSingle();
  if (!room?.property_id) return null;

  const { data: prop } = await admin
    .from("properties")
    .select(
      "id, name, address, settings, stripe_charges_enabled, stripe_payouts_enabled, stripe_onboarding_status, stripe_account_id"
    )
    .eq("id", room.property_id)
    .maybeSingle();
  if (!prop) return null;

  const propSettings = (prop.settings || {}) as Record<string, unknown>;
  return {
    id: prop.id,
    name: prop.name || "Your Property",
    address: prop.address || "",
    settings: propSettings,
    plan: (prop as Record<string, unknown>).plan as string || (propSettings.plan as string) || "free",
    stripe_charges_enabled: prop.stripe_charges_enabled ?? false,
    stripe_payouts_enabled: prop.stripe_payouts_enabled ?? false,
    stripe_onboarding_status: prop.stripe_onboarding_status ?? "not_started",
    stripe_account_id: prop.stripe_account_id ?? null,
  };
}

const ACTIVE_PROPERTY_COOKIE = "bedly-active-property";

/**
 * Returns every property the user can access — owned (`properties.owner_user_id`)
 * plus active team memberships (`team_members.auth_user_id, active = true`).
 *
 * Name is preserved for caller compatibility; semantics widened so collaborators
 * stop seeing empty results from aggregate routes (/api/tasks, /api/bookings-list,
 * /api/conversations, /api/rooms, /api/stats, /api/guests, /api/agreements/download).
 */
export async function getOwnedPropertyIds(userId: string): Promise<string[]> {
  const admin = createAdminClient();
  const [{ data: owned }, { data: memberships }] = await Promise.all([
    admin
      .from("properties")
      .select("id")
      .eq("owner_user_id", userId)
      .order("created_at", { ascending: true }),
    admin
      .from("team_members")
      .select("property_id")
      .eq("auth_user_id", userId)
      .eq("active", true),
  ]);
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const p of owned ?? []) {
    const id = p.id as string;
    if (!seen.has(id)) { seen.add(id); ids.push(id); }
  }
  for (const m of memberships ?? []) {
    const id = m.property_id as string;
    if (!seen.has(id)) { seen.add(id); ids.push(id); }
  }
  return ids;
}

export async function getPropertyId(): Promise<string> {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll() { return cookieStore.getAll(); }, setAll() {} } }
    );

    const { data: { user } } = await supabase.auth.getUser();
    // C-09: Do not fall back to a seed property — throw so callers surface a proper 401/500
    if (!user) throw new Error("Not authenticated");

    const admin = createAdminClient();

    // Check team_members. `.single()` would throw on multi-membership
    // (collaborator added to 2+ properties); `.limit(1).maybeSingle()` returns
    // the first or null without erroring. Cookie selection below handles the
    // multi-membership case explicitly.
    const { data: member } = await admin
      .from("team_members")
      .select("property_id")
      .eq("auth_user_id", user.id)
      .eq("active", true)
      .limit(1)
      .maybeSingle();

    if (member?.property_id) return member.property_id;

    // Multi-property: check if user has an explicit active property selected via cookie
    const activeCookieId = cookieStore.get(ACTIVE_PROPERTY_COOKIE)?.value;
    if (activeCookieId) {
      // Validate that this user actually owns the cookie-referenced property
      const { data: activeProp } = await admin
        .from("properties")
        .select("id")
        .eq("id", activeCookieId)
        .eq("owner_user_id", user.id)
        .maybeSingle();
      if (activeProp?.id) return activeProp.id;
    }

    // M-13: Replace O(n) JS loop over all properties with a targeted Supabase
    // filter. Uses owner_user_id column (added in migration 013) when available,
    // with a fallback to the JSONB settings path for backward compatibility.
    const { data: ownedProp } = await admin
      .from("properties")
      .select("id")
      .eq("owner_user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (ownedProp?.id) return ownedProp.id;

    // Fallback: query by JSONB settings for properties not yet migrated
    const { data: legacyProp } = await admin
      .from("properties")
      .select("id")
      .contains("settings", { owner_user_id: user.id })
      .limit(1)
      .maybeSingle();

    if (legacyProp?.id) return legacyProp.id;

    // C-09: No property found for this user — throw rather than silently accessing seed data
    throw new Error("Property not found for this user. Please complete account setup.");
  } catch (err) {
    // Re-throw — callers (API routes) must handle this as a 500 or 403
    throw err;
  }
}
