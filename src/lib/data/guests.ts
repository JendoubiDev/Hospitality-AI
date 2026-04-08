import { createAdminClient as createClient } from "@/lib/supabase/admin";

export async function findOrCreateGuest(guest: {
  name: string;
  email: string;
  phone: string;
}) {
  const supabase = createClient();

  // Check existing
  const { data: existing } = await supabase
    .from("guests")
    .select("*")
    .eq("email", guest.email)
    .single();

  if (existing) {
    // Update visits
    await supabase
      .from("guests")
      .update({
        visits_count: existing.visits_count + 1,
        last_stay: new Date().toISOString().split("T")[0],
        name: guest.name,
        phone: guest.phone,
      })
      .eq("id", existing.id);
    return existing;
  }

  // Create new
  const { data, error } = await supabase
    .from("guests")
    .insert({ ...guest, visits_count: 1 })
    .select()
    .single();
  if (error) throw error;
  return data;
}
