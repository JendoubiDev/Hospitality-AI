import { createAdminClient as createClient } from "@/lib/supabase/admin";

export async function findOrCreateGuest(guest: {
  name: string;
  email: string;
  phone: string;
  marketingConsent?: boolean;
}) {
  const supabase = createClient();

  // Check if guest already exists to properly increment visits_count
  const { data: existing } = await supabase
    .from("guests")
    .select("id, visits_count")
    .eq("email", guest.email)
    .single();

  if (existing) {
    // Update existing guest and increment visits_count
    const { data, error } = await supabase
      .from("guests")
      .update({
        name: guest.name,
        phone: guest.phone,
        visits_count: (existing.visits_count || 0) + 1,
        last_stay: new Date().toISOString().split("T")[0],
        marketing_consent: guest.marketingConsent || false,
        marketing_consent_at: guest.marketingConsent ? new Date().toISOString() : null,
      })
      .eq("id", existing.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  // Insert new guest
  const { data, error } = await supabase
    .from("guests")
    .insert({
      name: guest.name,
      email: guest.email,
      phone: guest.phone,
      visits_count: 1,
      last_stay: new Date().toISOString().split("T")[0],
      marketing_consent: guest.marketingConsent || false,
      marketing_consent_at: guest.marketingConsent ? new Date().toISOString() : null,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}
