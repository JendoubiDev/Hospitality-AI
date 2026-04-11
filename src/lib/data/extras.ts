import { createClient } from "@/lib/supabase/server";

export async function getExtras(propertyId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("extras")
    .select("*")
    .eq("active", true)
    .order("price");
  if (propertyId) {
    query = query.eq("property_id", propertyId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
