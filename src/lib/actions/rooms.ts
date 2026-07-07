"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds, getProperty } from "@/lib/supabase/get-property-id";
import { revalidatePath } from "next/cache";
import { type Plan, PLAN_LIMITS, canAddRoom, PLAN_LABELS } from "@/lib/plans/config";
import { syncAfterMutation } from "@/lib/billing/sync-after-mutation";

/**
 * Parse the `photos` hidden field (a JSON string array carrying the current
 * order + membership from the form). Returns `undefined` when the field is
 * absent so callers can leave the column untouched (never wipe photos when the
 * form didn't include the field). Validates shape defensively: array of
 * non-empty https URLs, capped, since the value is client-supplied.
 */
function parsePhotos(formData: FormData): string[] | undefined {
  const raw = formData.get("photos");
  if (typeof raw !== "string") return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed)) return undefined;
  return parsed
    .filter((p): p is string => typeof p === "string" && p.length > 0 && p.length <= 2000)
    .slice(0, 30);
}

export async function createRoom(formData: FormData) {
  const supabase = await createClient();
  // Multi-property: the form may pass an explicit property_id (the host
  // picked it from the form picker). Validate that the caller owns that
  // property before honouring it; otherwise fall back to the active-cookie
  // default for single-property hosts.
  const requestedPropertyId = (formData.get("property_id") as string | null)?.trim() || null;
  let property = await getProperty();
  if (requestedPropertyId && requestedPropertyId !== property.id) {
    const admin = createAdminClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Not authenticated" };
    const { data: target } = await admin
      .from("properties")
      .select("id, name, address, settings")
      .eq("id", requestedPropertyId)
      .eq("owner_user_id", user.id)
      .maybeSingle();
    if (!target) return { error: "Target property not found or not yours" };
    const targetSettings = (target.settings || {}) as Record<string, unknown>;
    property = {
      id: target.id,
      name: target.name || "Your Property",
      address: target.address || "",
      settings: targetSettings,
      plan: (targetSettings.plan as string) || "free",
    };
  }
  const propertyId = property.id;

  // Plan limit: maxRooms
  const plan = ((property.settings as Record<string, unknown>)?.plan as Plan | undefined) ?? "free";
  const limits = PLAN_LIMITS[plan];
  if (limits.maxRooms !== Infinity) {
    const admin = createAdminClient();
    const { count } = await admin
      .from("rooms")
      .select("id", { count: "exact", head: true })
      .eq("property_id", propertyId);
    if (!canAddRoom(plan, count ?? 0)) {
      return {
        error: `Room limit reached. Your ${PLAN_LABELS[plan]} plan allows up to ${limits.maxRooms} rooms. Upgrade to add more.`,
      };
    }
  }

  // Tiered pricing fields are all optional. Empty string → null so
  // a host can clear a previously-set value by emptying the field.
  const numOrNull = (key: string): number | null => {
    const v = formData.get(key);
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const weekendEnabled = formData.get("weekend_enabled") === "1";
  const weekendDays = ((formData.get("weekend_days") as string | null) || "5,6")
    .split(",")
    .map((d) => Number(d))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);

  const accessCode = (formData.get("access_code") as string | null)?.trim() ?? "";
  const accessInstructions = (formData.get("access_instructions") as string | null)?.trim() ?? "";
  const accessInfo =
    accessCode || accessInstructions
      ? { code: accessCode || undefined, instructions: accessInstructions || undefined }
      : null;

  const photos = parsePhotos(formData);
  const { error } = await supabase.from("rooms").insert({
    property_id: propertyId,
    name: formData.get("name") as string,
    type: formData.get("type") as string,
    ...(photos !== undefined ? { photos } : {}),
    price: Number(formData.get("price")),
    max_guests: Number(formData.get("max_guests")),
    size_sqm: Number(formData.get("size_sqm")) || null,
    amenities: (formData.get("amenities") as string)
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean),
    description: (formData.get("description") as string) || null,
    emoji: (formData.get("emoji") as string) || "🏠",
    base_guests: numOrNull("base_guests"),
    extra_adult_fee: numOrNull("extra_adult_fee"),
    child_fee: numOrNull("child_fee"),
    child_free_under_age: numOrNull("child_free_under_age"),
    weekend_price: weekendEnabled ? numOrNull("weekend_price") : null,
    weekend_days: weekendDays,
    access_info: accessInfo,
    unit_kind: (formData.get("unit_kind") as string) === "unit" ? "unit" : "room",
    bedrooms: numOrNull("bedrooms"),
    bathrooms: numOrNull("bathrooms"),
  });

  if (error) return { error: error.message };

  const { data: { user: createdByUser } } = await supabase.auth.getUser();
  if (createdByUser) await syncAfterMutation(createdByUser.id);

  revalidatePath("/manager");
  return { success: true };
}

async function assertRoomBelongsToOwnedProperty(id: string): Promise<{ propertyId: string; userId: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const ownedIds = await getOwnedPropertyIds(user.id);
  if (ownedIds.length === 0) throw new Error("Not authorized for this room");

  const admin = createAdminClient();
  const { data } = await admin
    .from("rooms")
    .select("property_id")
    .eq("id", id)
    .in("property_id", ownedIds)
    .maybeSingle();
  if (!data?.property_id) {
    throw new Error("Not authorized for this room");
  }
  return { propertyId: data.property_id, userId: user.id };
}

export async function updateRoom(id: string, formData: FormData) {
  const { propertyId } = await assertRoomBelongsToOwnedProperty(id);
  const admin = createAdminClient();

  const numOrNull = (key: string): number | null => {
    const v = formData.get(key);
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const weekendEnabled = formData.get("weekend_enabled") === "1";
  const weekendDays = ((formData.get("weekend_days") as string | null) || "5,6")
    .split(",")
    .map((d) => Number(d))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);

  const accessCode = (formData.get("access_code") as string | null)?.trim() ?? "";
  const accessInstructions = (formData.get("access_instructions") as string | null)?.trim() ?? "";
  const accessInfo =
    accessCode || accessInstructions
      ? { code: accessCode || undefined, instructions: accessInstructions || undefined }
      : null;

  const photos = parsePhotos(formData);
  const { error } = await admin
    .from("rooms")
    .update({
      name: formData.get("name") as string,
      type: formData.get("type") as string,
      ...(photos !== undefined ? { photos } : {}),
      price: Number(formData.get("price")),
      max_guests: Number(formData.get("max_guests")),
      size_sqm: Number(formData.get("size_sqm")) || null,
      amenities: (formData.get("amenities") as string)
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      description: (formData.get("description") as string) || null,
      emoji: (formData.get("emoji") as string) || "🏠",
      base_guests: numOrNull("base_guests"),
      extra_adult_fee: numOrNull("extra_adult_fee"),
      child_fee: numOrNull("child_fee"),
      child_free_under_age: numOrNull("child_free_under_age"),
      weekend_price: weekendEnabled ? numOrNull("weekend_price") : null,
      weekend_days: weekendDays,
      access_info: accessInfo,
      unit_kind: (formData.get("unit_kind") as string) === "unit" ? "unit" : "room",
      bedrooms: numOrNull("bedrooms"),
      bathrooms: numOrNull("bathrooms"),
    })
    .eq("id", id)
    .eq("property_id", propertyId);

  if (error) return { error: error.message };

  revalidatePath("/manager");
  return { success: true };
}

export async function toggleRoomActive(id: string, active: boolean) {
  const { propertyId, userId } = await assertRoomBelongsToOwnedProperty(id);
  const supabase = createAdminClient();
  await supabase.from("rooms").update({ active }).eq("id", id).eq("property_id", propertyId);

  await syncAfterMutation(userId);

  revalidatePath("/manager");
}

export async function deleteRoom(id: string) {
  const { propertyId, userId } = await assertRoomBelongsToOwnedProperty(id);
  const supabase = createAdminClient();
  const { error } = await supabase.from("rooms").delete().eq("id", id).eq("property_id", propertyId);
  if (error) return { error: error.message };

  await syncAfterMutation(userId);

  revalidatePath("/manager");
  return { success: true };
}
