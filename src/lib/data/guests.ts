import { createAdminClient as createClient } from "@/lib/supabase/admin";

export async function findOrCreateGuest(guest: {
  name: string;
  email: string;
  phone: string;
  marketingConsent?: boolean;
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
    const updateData: Record<string, unknown> = {
      visits_count: existing.visits_count + 1,
      last_stay: new Date().toISOString().split("T")[0],
      name: guest.name,
      phone: guest.phone,
    };
    // Update marketing consent if newly given (don't revoke existing)
    if (guest.marketingConsent && !existing.marketing_consent) {
      updateData.marketing_consent = true;
      updateData.marketing_consent_at = new Date().toISOString();
    }
    await supabase
      .from("guests")
      .update(updateData)
      .eq("id", existing.id);
    return existing;
  }

  // Create new
  const { data, error } = await supabase
    .from("guests")
    .insert({
      name: guest.name,
      email: guest.email,
      phone: guest.phone,
      visits_count: 1,
      marketing_consent: guest.marketingConsent || false,
      marketing_consent_at: guest.marketingConsent ? new Date().toISOString() : null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}
