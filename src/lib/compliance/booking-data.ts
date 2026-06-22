/**
 * loadComplianceBooking — fetch a booking from Supabase and map it into a
 * ComplianceBooking value object ready for any compliance formatter
 * (Alloggiati, ROS 1000, …).
 *
 * This function is intentionally free of IT-born / needsManual logic —
 * it returns ALL guests as data.  Authority-specific skip / throw logic
 * lives in the submit path of each authority's API module.
 */

import type { ComplianceBooking, ComplianceGuest } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadComplianceBooking(bookingId: string, admin: SupabaseClient<any, any, any>): Promise<ComplianceBooking> {
  const { data, error } = await admin
    .from("bookings")
    .select(`
      booking_ref, check_in, check_out,
      guests(email),
      rooms!inner(properties!inner(name, address)),
      booking_guests(
        id, email,
        first_name, last_name, full_name, sex, birth_date,
        birth_place_country, nationality, residence_country,
        doc_type, doc_number, doc_issuing_country, is_minor, created_at
      )
    `)
    .eq("id", bookingId)
    .single();

  if (error || !data) {
    throw new Error(`Could not fetch booking: ${error?.message}`);
  }

  const roomRaw = data.rooms as unknown;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as { properties: unknown } | null;
  const propRaw = room?.properties;
  const prop = (Array.isArray(propRaw) ? propRaw[0] : propRaw) as { name: string; address: string } | null;

  const bookerRaw = data.guests as unknown;
  const booker = (Array.isArray(bookerRaw) ? bookerRaw[0] : bookerRaw) as { email?: string | null } | null;
  const bookerEmail = booker?.email?.toLowerCase() ?? null;

  const guests = (data.booking_guests ?? []) as Array<{
    id: string; email: string | null;
    first_name: string | null; last_name: string | null; full_name: string;
    sex: "M" | "F" | null; birth_date: string; birth_place_country: string | null;
    nationality: string; residence_country: string | null;
    doc_type: string | null; doc_number: string | null; doc_issuing_country: string | null;
    is_minor: boolean; created_at: string;
  }>;

  const nights = Math.round(
    (new Date(data.check_out).getTime() - new Date(data.check_in).getTime()) / 86_400_000
  );

  const sorted = [...guests].sort((a, b) => {
    if (a.is_minor !== b.is_minor) return a.is_minor ? 1 : -1;
    if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });

  const bookerRow = bookerEmail
    ? sorted.find((g) => (g.email ?? "").toLowerCase() === bookerEmail)
    : null;
  const leadGuestId = (bookerRow ?? sorted.find((g) => !g.is_minor) ?? sorted[0])?.id;

  const complianceGuests: ComplianceGuest[] = sorted.map((g) => {
    let firstName = g.first_name ?? "";
    let lastName = g.last_name ?? "";
    if (!firstName && !lastName && g.full_name) {
      const parts = g.full_name.trim().split(/\s+/);
      lastName = parts.pop() ?? "";
      firstName = parts.join(" ");
    }
    return {
      firstName, lastName,
      sex: g.sex ?? ("" as "M" | "F"),
      birthDate: g.birth_date,
      birthCountry: g.birth_place_country ?? g.nationality,
      nationality: g.nationality,
      residenceCountry: g.residence_country ?? g.nationality,
      docType: (g.doc_type ?? "passport") as ComplianceGuest["docType"],
      docNumber: g.doc_number ?? "",
      docIssuingCountry: g.doc_issuing_country ?? g.nationality,
      isMinor: g.is_minor,
      isLeadGuest: g.id === leadGuestId,
    };
  });

  const compBooking: ComplianceBooking = {
    bookingRef: data.booking_ref,
    checkIn: data.check_in,
    checkOut: data.check_out,
    nights,
    propertyName: prop?.name ?? "",
    propertyAddress: prop?.address ?? "",
    guests: complianceGuests,
  };

  return compBooking;
}
