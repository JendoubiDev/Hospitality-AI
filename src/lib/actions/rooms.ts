"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProperty, getPropertyId } from "@/lib/supabase/get-property-id";
import { revalidatePath } from "next/cache";
import { type Plan, PLAN_LIMITS, canAddRoom, PLAN_LABELS } from "@/lib/plans/config";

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

  const { error } = await supabase.from("rooms").insert({
    property_id: propertyId,
    name: formData.get("name") as string,
    type: formData.get("type") as string,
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
  });

  if (error) return { error: error.message };

  revalidatePath("/manager");
  return { success: true };
}

async function assertRoomBelongsToUser(id: string): Promise<void> {
  const propertyId = await getPropertyId();
  const admin = createAdminClient();
  const { data } = await admin
    .from("rooms")
    .select("property_id")
    .eq("id", id)
    .single();
  if (!data || data.property_id !== propertyId) {
    throw new Error("Not authorized for this room");
  }
}

export async function updateRoom(id: string, formData: FormData) {
  await assertRoomBelongsToUser(id);
  const supabase = await createClient();

  const numOrNull = (key: string): number | null => {
    const v = formData.get(key);
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const { error } = await supabase
    .from("rooms")
    .update({
      name: formData.get("name") as string,
      type: formData.get("type") as string,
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
    })
    .eq("id", id);

  if (error) return { error: error.message };

  revalidatePath("/manager");
  return { success: true };
}

export async function toggleRoomActive(id: string, active: boolean) {
  await assertRoomBelongsToUser(id);
  const supabase = await createClient();
  await supabase.from("rooms").update({ active }).eq("id", id);
  revalidatePath("/manager");
}

export async function deleteRoom(id: string) {
  await assertRoomBelongsToUser(id);
  const supabase = createAdminClient();
  const { error } = await supabase.from("rooms").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/manager");
  return { success: true };
}
