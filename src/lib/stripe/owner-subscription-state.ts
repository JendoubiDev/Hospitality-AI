import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Single writer of subscription state onto a host's properties: sets top-level
 * columns (plan, billing_model, stripe_*) and merges the settings JSONB, across
 * every non-archived property the user owns. Shared by the Stripe webhook and
 * the opt-in migrate endpoint so they never drift. Column is authoritative
 * (Session 11 / Phase 3) — never rely on settings.* to rescue state.
 */
export async function writeOwnerSubscriptionState(
  admin: SupabaseClient,
  userId: string,
  patches: { settingsPatch: Record<string, unknown>; columnPatch?: Record<string, unknown> },
): Promise<void> {
  // Dual ownership lookup, merged by id — matches the webhook's original
  // ownerProperties: by the owner_user_id column AND by legacy
  // settings.owner_user_id (pre-column rows). Preserving both keeps the
  // refactor behaviour-identical.
  const { data: byOwner, error: ownerErr } = await admin
    .from("properties")
    .select("id, settings")
    .eq("owner_user_id", userId);
  if (ownerErr) throw ownerErr;
  const { data: bySettings, error: settingsErr } = await admin
    .from("properties")
    .select("id, settings")
    .contains("settings", { owner_user_id: userId });
  if (settingsErr) throw settingsErr;

  const merged = new Map<string, { id: string; settings: Record<string, unknown> | null }>();
  for (const property of [...(byOwner ?? []), ...(bySettings ?? [])]) {
    merged.set(property.id, {
      id: property.id,
      settings: (property.settings as Record<string, unknown> | null) ?? null,
    });
  }
  const rows = [...merged.values()];
  if (rows.length === 0) {
    console.warn(`[owner-subscription-state] no property for owner ${userId}`);
    return;
  }
  for (const property of rows) {
    const currentSettings = property.settings || {};
    const { error } = await admin
      .from("properties")
      .update({ ...(patches.columnPatch ?? {}), settings: { ...currentSettings, ...patches.settingsPatch } })
      .eq("id", property.id);
    if (error) throw error;
  }
}
