import { createClient } from "@/lib/supabase/server";

export async function getExtras() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("extras")
    .select("*")
    .eq("active", true)
    .order("price");
  if (error) throw error;
  return data;
}
