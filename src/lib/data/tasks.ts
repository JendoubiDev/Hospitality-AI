import { createClient } from "@/lib/supabase/server";

export async function getTasks(propertyId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false });

  if (propertyId) {
    query = query.eq("property_id", propertyId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function updateTaskStatus(id: string, status: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
}
