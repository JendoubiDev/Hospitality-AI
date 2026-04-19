"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createRoom(formData: FormData) {
  const supabase = await createClient();
  const propertyId = await getPropertyId();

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
  });

  if (error) return { error: error.message };

  revalidatePath("/manager");
  redirect("/manager/rooms");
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
    })
    .eq("id", id);

  if (error) return { error: error.message };

  revalidatePath("/manager");
  redirect("/manager/rooms");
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
  redirect("/manager/rooms");
}
