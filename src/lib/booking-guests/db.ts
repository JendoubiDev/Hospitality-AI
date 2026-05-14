import { createAdminClient } from "@/lib/supabase/admin";
import { generateBookingGuestToken } from "./token";
import {
  computeIsMinor,
  validateGuestInput,
  type BookingGuestInput,
} from "./types";

/**
 * Insert the per-booking guest manifest. Called from `submitBooking`
 * after the bookings row is created. Adults get a fresh upload token +
 * expiry; minors are anagraphic-only (no token, no email — parent
 * owns the registration).
 *
 * Validation here is the server-side mirror of the widget validators
 * — never trust the client. We use a single-statement bulk insert so
 * a partial failure aborts the whole manifest (no orphan adults).
 *
 * Returns the inserted row ids (in input order) so the caller can
 * resolve parent linkages without a follow-up SELECT.
 */
export async function createBookingGuests(args: {
  bookingId: string;
  guests: BookingGuestInput[];
  checkInDate: string; // YYYY-MM-DD — used for the at-check-in age calc
}): Promise<{ ids: string[]; error: string | null }> {
  const { bookingId, guests, checkInDate } = args;
  if (guests.length === 0) return { ids: [], error: null };

  // Validate every entry up front. One failure = whole manifest rejected.
  for (const g of guests) {
    const err = validateGuestInput(g);
    if (err) return { ids: [], error: err };
  }

  const admin = createAdminClient();

  // Two passes: first the parents (adults + standalone minors), then
  // any minors that reference a sibling parentGuestId. We need the
  // first-pass ids to resolve the parent FK on the second pass.
  const adultsAndStandalone = guests.filter((g) => !g.parentGuestId);
  const minorsWithParent = guests.filter((g) => Boolean(g.parentGuestId));

  // Local lookup: input-array index of the parent → returned id.
  // Callers reference parents by their position in the input array.
  const indexById = new Map<number, string>();

  // Pass 1 — insert all adults + standalone minors WITHOUT tokens.
  // We can't sign the HMAC until we know the row id (the binding),
  // so we do a two-step "insert, then update with signed token" for
  // adults below.
  const firstPassRows = adultsAndStandalone.map((g) => {
    const isMinor = computeIsMinor(g.birthDate, checkInDate);
    // Derive full_name from split fields when both are provided; fall back
    // to the legacy fullName for backward-compatible bookings.
    const derivedFullName =
      g.firstName && g.lastName
        ? `${g.firstName.trim()} ${g.lastName.trim()}`
        : g.fullName.trim();
    return {
      booking_id: bookingId,
      full_name: derivedFullName,
      first_name: g.firstName?.trim() || null,
      last_name: g.lastName?.trim() || null,
      birth_date: g.birthDate,
      birth_place: g.birthPlace?.trim() || null,
      nationality: g.nationality.toUpperCase(),
      sex: g.sex ?? null,
      birth_place_country: g.birthPlaceCountry?.toUpperCase() || null,
      residence_country: g.residenceCountry?.toUpperCase() || null,
      doc_type: g.docType || null,
      doc_number: g.docNumber?.trim() || null,
      doc_issuing_country: g.docIssuingCountry?.toUpperCase() || null,
      is_minor: isMinor,
      email: !isMinor ? (g.email?.trim().toLowerCase() ?? null) : null,
      ai_verification_status: "pending" as const,
    };
  });

  if (firstPassRows.length > 0) {
    const { data: firstInserted, error: firstErr } = await admin
      .from("booking_guests")
      .insert(firstPassRows)
      .select("id, is_minor");
    if (firstErr) {
      console.error("[createBookingGuests] first-pass insert failed:", firstErr);
      return { ids: [], error: "Could not save guest manifest" };
    }
    (firstInserted ?? []).forEach((row, i) => {
      const inputIndex = guests.indexOf(adultsAndStandalone[i]);
      indexById.set(inputIndex, row.id as string);
    });

    // Sign + persist tokens for the adults. One UPDATE per row keeps
    // the HMAC binding tight (signed against the actual DB id, not a
    // placeholder). Failure here doesn't break the booking — the host
    // can resend the upload link from the dashboard.
    for (const row of firstInserted ?? []) {
      if (row.is_minor) continue;
      const { token, expiresAt } = generateBookingGuestToken(row.id as string);
      const { error: tokenErr } = await admin
        .from("booking_guests")
        .update({
          doc_upload_token: token,
          doc_upload_token_expires_at: expiresAt.toISOString(),
        })
        .eq("id", row.id);
      if (tokenErr) {
        console.error(
          "[createBookingGuests] token update failed for guest",
          row.id,
          tokenErr,
        );
        // Soft fail — booking is saved, host can re-issue from dashboard
      }
    }
  }

  // Pass 2: minors with a parent reference. The widget passes
  // `parentGuestId` as a stringified position-index ("0", "1", ...) —
  // we resolve to the real DB id here.
  if (minorsWithParent.length > 0) {
    const secondPassRows = minorsWithParent.map((g) => {
      const isMinor = computeIsMinor(g.birthDate, checkInDate);
      const parentInputIndex = parseInt(g.parentGuestId ?? "", 10);
      const parentDbId = indexById.get(parentInputIndex) ?? null;
      const derivedFullName =
        g.firstName && g.lastName
          ? `${g.firstName.trim()} ${g.lastName.trim()}`
          : g.fullName.trim();
      return {
        booking_id: bookingId,
        full_name: derivedFullName,
        first_name: g.firstName?.trim() || null,
        last_name: g.lastName?.trim() || null,
        birth_date: g.birthDate,
        birth_place: g.birthPlace?.trim() || null,
        nationality: g.nationality.toUpperCase(),
        // Minors — collect identity fields but no doc fields (parent covers)
        sex: g.sex ?? null,
        birth_place_country: g.birthPlaceCountry?.toUpperCase() || null,
        residence_country: g.residenceCountry?.toUpperCase() || null,
        doc_type: null,
        doc_number: null,
        doc_issuing_country: null,
        is_minor: isMinor,
        parent_guest_id: parentDbId,
        // Minors get no email/token regardless of what the client sent
        email: null,
        doc_upload_token: null,
        doc_upload_token_expires_at: null,
        ai_verification_status: "pending" as const,
      };
    });
    const { data: secondInserted, error: secondErr } = await admin
      .from("booking_guests")
      .insert(secondPassRows)
      .select("id");
    if (secondErr) {
      // Delete pass-1 rows to prevent orphan adults with live upload tokens.
      // Not atomic (Supabase JS has no transaction API), but eliminates the
      // steady-state orphan case. The host would otherwise see adults in the
      // manifest panel with no minors attached and an unsent upload link.
      const orphanIds = [...indexById.values()];
      if (orphanIds.length > 0) {
        await admin.from("booking_guests").delete().in("id", orphanIds);
      }
      console.error("[createBookingGuests] second-pass insert failed:", secondErr);
      return { ids: [], error: "Could not save minor manifest" };
    }
    (secondInserted ?? []).forEach((row, i) => {
      const inputIndex = guests.indexOf(minorsWithParent[i]);
      indexById.set(inputIndex, row.id as string);
    });
  }

  // Re-emit ids in original input order
  const ids: string[] = [];
  for (let i = 0; i < guests.length; i++) {
    const id = indexById.get(i);
    if (id) ids.push(id);
  }
  return { ids, error: null };
}
