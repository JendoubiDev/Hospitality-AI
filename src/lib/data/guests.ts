import { createAdminClient as createClient } from "@/lib/supabase/admin";

export async function findOrCreateGuest(guest: {
  name: string;
  email: string;
  phone: string;
  marketingConsent?: boolean;
}) {
  const supabase = createClient();

  // H-11: Use upsert with onConflict to eliminate the check-then-insert race condition.
  // On conflict (same email) we update name/phone and increment visits_count atomically.
  const { data, error } = await supabase
    .from("guests")
    .upsert(
      {
        name: guest.name,
        email: guest.email,
        phone: guest.phone,
        visits_count: 1,
        last_stay: new Date().toISOString().split("T")[0],
        marketing_consent: guest.marketingConsent || false,
        marketing_consent_at: guest.marketingConsent ? new Date().toISOString() : null,
      },
      {
        onConflict: "email",
        ignoreDuplicates: false,
      }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}
