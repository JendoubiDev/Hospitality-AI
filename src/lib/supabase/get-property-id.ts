import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "./admin";
import { setHostContext } from "@/lib/sentry-context";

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
    .select("id, name, address, settings, plan, billing_model, owner_user_id")
    .eq("id", id)
    .single();

  const settings = (data?.settings || {}) as Record<string, unknown>;
  // Re-tag with owner now that we have it (getPropertyId already tagged
  // property_id, but only the owner is available here for some callers).
  setHostContext({
    ownerId: (data as { owner_user_id?: string | null } | null)?.owner_user_id,
    propertyId: data?.id || id,
  });
  return {
    id: data?.id || id,
    name: data?.name || "Your Property",
    address: data?.address || "",
    settings,
    // `plan` column is authoritative (backfilled in migration 107; written by
    // Stripe webhook + gift redemption). It is NOT NULL DEFAULT 'free', so the
    // settings.plan term is a no-op — do not rely on it (see plans/server.ts).
    plan: ((data as { plan?: string | null } | null)?.plan) || (settings.plan as string) || "free",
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
 * Returns the full property shape PLUS the Stripe Connect flags so
 * callers can gate on payment-channel availability without a second query.
 *
 * T16 host-account refactor: the four flags are sourced from the FK-joined
 * `stripe_connect_accounts` row, not the deprecated columns on `properties`.
 * The return shape is preserved so callers (lib/actions/booking.ts) don't
 * have to change. The columns themselves will be dropped in T18.
 */
export async function getPropertyByRoomId(roomId: string): Promise<
  (PropertyInfo & {
    owner_user_id: string | null;
    max_booking_window_days: number | null;
    stripe_charges_enabled: boolean;
    stripe_payouts_enabled: boolean;
    stripe_onboarding_status: string;
    stripe_account_id: string | null;
    /** Migration 073 — "self" (lockbox/keypad) or "concierge" (front-desk). */
    checkin_type: "self" | "concierge";
    /** Migration 099 — property billing currency ("EUR" | "CHF"). */
    currency: string | null;
  }) | null
> {
  const admin = createAdminClient();
  const { data: room } = await admin
    .from("rooms")
    .select("property_id")
    .eq("id", roomId)
    .maybeSingle();
  if (!room?.property_id) return null;

  type ConnectAccountRel = {
    stripe_account_id: string | null;
    charges_enabled: boolean | null;
    payouts_enabled: boolean | null;
    onboarding_status: string | null;
  };
  type PropertyWithAccount = {
    id: string;
    name: string | null;
    address: string | null;
    settings: unknown;
    currency: string | null;
    owner_user_id: string | null;
    max_booking_window_days: number | null;
    checkin_type: string | null;
    connect_account?: ConnectAccountRel | ConnectAccountRel[] | null;
  };

  const { data: propRaw } = await admin
    .from("properties")
    .select(
      `id, name, address, settings, currency, owner_user_id, max_booking_window_days, checkin_type,
       connect_account:stripe_connect_accounts(stripe_account_id, charges_enabled, payouts_enabled, onboarding_status)`
    )
    .eq("id", room.property_id)
    .maybeSingle();
  const prop = propRaw as PropertyWithAccount | null;
  if (!prop) return null;

  const propSettings = (prop.settings || {}) as Record<string, unknown>;
  // Tag the Sentry scope so any error captured downstream in this request
  // (booking submit, payment intent, etc.) routes to the right pilot
  // Slack channel via /api/sentry/webhook.
  setHostContext({ ownerId: prop.owner_user_id, propertyId: prop.id });
  const checkinType: "self" | "concierge" =
    prop.checkin_type === "concierge" ? "concierge" : "self";
  const connectAccount = Array.isArray(prop.connect_account)
    ? prop.connect_account[0]
    : prop.connect_account;
  return {
    id: prop.id,
    name: prop.name || "Your Property",
    address: prop.address || "",
    settings: propSettings,
    plan: (propSettings.plan as string) || "free",
    owner_user_id: prop.owner_user_id ?? null,
    max_booking_window_days: prop.max_booking_window_days ?? null,
    stripe_charges_enabled: connectAccount?.charges_enabled === true,
    stripe_payouts_enabled: connectAccount?.payouts_enabled === true,
    stripe_onboarding_status: connectAccount?.onboarding_status ?? "not_started",
    stripe_account_id: connectAccount?.stripe_account_id ?? null,
    checkin_type: checkinType,
    currency: prop.currency ?? null,
  };
}

const ACTIVE_PROPERTY_COOKIE = "bedly-active-property";

/**
 * Returns every property the user can access — owned (`properties.owner_user_id`)
 * plus active team memberships (`team_members.auth_user_id, active = true`).
 *
 * Name is preserved for caller compatibility; semantics widened so collaborators
 * stop seeing empty results from aggregate routes (/api/tasks, /api/bookings-list,
 * /api/conversations, /api/rooms, /api/stats, /api/guests).
 */
// P-H1: React.cache() dedupes within a single request/render pass. The manager
// home page fires 6 parallel fetches, each resolving property scope — without
// this, that's 6× the team_members + properties round-trips per page load.
export const getOwnedPropertyIds = cache(async (userId: string): Promise<string[]> => {
  const admin = createAdminClient();
  const [{ data: owned }, { data: memberships }] = await Promise.all([
    admin
      .from("properties")
      .select("id")
      .eq("owner_user_id", userId)
      .order("created_at", { ascending: true }),
    admin
      .from("team_members")
      // Select property_ids (array, migration 085) for per-property scope.
      // Falls back to property_id (single FK) when property_ids is NULL.
      .select("property_id, property_ids")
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
    // property_ids (array) takes precedence over property_id when set.
    // NULL property_ids = full access to all owner's properties (legacy).
    const scopedIds = (m as { property_ids?: string[] | null }).property_ids;
    const targets: string[] =
      scopedIds && scopedIds.length > 0
        ? scopedIds
        : [m.property_id as string];
    for (const id of targets) {
      if (id && !seen.has(id)) { seen.add(id); ids.push(id); }
    }
  }
  // Tag the user as ownerId — for routes that operate across all their
  // properties (e.g. /api/conversations aggregating inbox across 3 properties
  // for Andrea), this is the most precise routing signal we have.
  setHostContext({ ownerId: userId });
  return ids;
});

/**
 * Returns the array of property IDs in scope for the current request.
 *
 * Source of truth: `bedly-active-property` cookie.
 * - Cookie absent or empty → returns ALL owned property IDs (scope = "all")
 * - Cookie = valid owned UUID → returns [that UUID] (scope = that property)
 * - Cookie = stale/unowned UUID → returns ALL owned (safe fallback; the
 *   client will heal the cookie on next switch)
 */
export async function getScopedPropertyIds(
  userId: string,
  /** For testing: skip the DB call and use this list instead. */
  _ownedIds?: string[]
): Promise<string[]> {
  const ownedIds = _ownedIds ?? (await getOwnedPropertyIds(userId));
  if (ownedIds.length === 0) return [];

  const cookieStore = await cookies();
  const scope = cookieStore.get(ACTIVE_PROPERTY_COOKIE)?.value;

  if (!scope) return ownedIds;
  return ownedIds.includes(scope) ? [scope] : ownedIds;
}

// E-5 (Round 2 audit): scope-sensitive client fetches (PR #299) pass an
// explicit `?property_id=` to bypass a stale cookie during the switch race.
// guests, dashboard, tasks GET, and bookings-list had all hand-copied the
// same `explicitId && scopedIds.includes(explicitId) ? [explicitId] :
// scopedIds` check — correctness depended on every future route author
// repeating it; a route that trusted the raw param would silently
// reintroduce a cross-tenant read. This is the single enforced entry point
// for that pattern — callers can no longer skip the ownership check because
// it's baked in.
//
// (rooms.ts and conversations.ts have a superficially similar but distinct
// shape — an explicit id that fails ownership returns an EMPTY result
// rather than falling back to the default scope — and each is a lone
// occurrence, so there's no duplication to collapse there.)
export async function resolveScopedPropertyIds(
  userId: string,
  explicitPropertyId: string | null | undefined
): Promise<string[]> {
  const scopedIds = await getScopedPropertyIds(userId);
  if (explicitPropertyId && scopedIds.includes(explicitPropertyId)) {
    return [explicitPropertyId];
  }
  return scopedIds;
}

// P-H1/P-M2: cache() dedupes per request. getPropertyId is called from many
// API handlers and indirectly via getProperty/tryGetPropertyId — without this
// each call re-runs auth.getUser() + 2-3 DB queries.
export const getPropertyId = cache(async (): Promise<string> => {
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

    if (member?.property_id) {
      // Collaborator branch — we know the property but not the property's owner.
      // Tag property_id only; the registry's propertyId fallback handles routing.
      setHostContext({ propertyId: member.property_id });
      return member.property_id;
    }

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
      if (activeProp?.id) {
        // Owner branch via cookie — both ids are known.
        setHostContext({ ownerId: user.id, propertyId: activeProp.id });
        return activeProp.id;
      }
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

    if (ownedProp?.id) {
      setHostContext({ ownerId: user.id, propertyId: ownedProp.id });
      return ownedProp.id;
    }

    // C-09: No property found for this user — throw rather than silently accessing seed data
    throw new Error("Property not found for this user. Please complete account setup.");
  } catch (err) {
    // Re-throw — callers (API routes) must handle this as a 500 or 403
    throw err;
  }
});
