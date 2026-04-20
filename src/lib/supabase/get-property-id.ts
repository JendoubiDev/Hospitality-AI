import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "./admin";

const FALLBACK_PROPERTY_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Gets the property_id for the current authenticated user.
 * Used in API routes (server-side only).
 */
export interface PropertyInfo {
  id: string;
  name: string;
  address: string;
  settings: Record<string, unknown>;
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

  return {
    id: data?.id || id,
    name: data?.name || "Your Property",
    address: data?.address || "",
    settings: (data?.settings || {}) as Record<string, unknown>,
  };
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
    if (!user) return FALLBACK_PROPERTY_ID;

    const admin = createAdminClient();

    // Check team_members
    const { data: member } = await admin
      .from("team_members")
      .select("property_id")
      .eq("auth_user_id", user.id)
      .eq("active", true)
      .single();

    if (member?.property_id) return member.property_id;

    // Check properties where this user is the owner
    const { data: props } = await admin
      .from("properties")
      .select("id, settings")
      .limit(20);

    if (props) {
      for (const p of props) {
        const s = (p.settings || {}) as Record<string, unknown>;
        if (s.owner_user_id === user.id) return p.id;
      }
    }

    return FALLBACK_PROPERTY_ID;
  } catch {
    return FALLBACK_PROPERTY_ID;
  }
}
