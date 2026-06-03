import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { ensureCompanionPlaceholders } from "@/lib/booking-guests/placeholders";

/**
 * GET /api/manager/bookings/[id]/guests
 * Manager view of the booking manifest. Returns one row per booking_guest
 * with status, doc info, and reminder timestamps. RLS-equivalent guard
 * here in the API layer (instead of relying solely on the policy)
 * because the admin client we use bypasses RLS — the policy still
 * applies to authenticated callers, but service-role queries need an
 * explicit ownership check.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id: bookingId } = await params;

  const admin = createAdminClient();

  // Confirm the booking belongs to a property the host owns or
  // collaborates on. Reusing getOwnedPropertyIds keeps the rule in one
  // place — same source of truth as the manager dashboard's data fetch.
  const { data: booking } = await admin
    .from("bookings")
    .select("id, adults, children, rooms(property_id)")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propertyId = (room as { property_id?: string } | null)?.property_id;
  if (!propertyId) {
    return NextResponse.json({ error: "Booking has no property" }, { status: 404 });
  }
  const allowed = await getOwnedPropertyIds(auth.user.id);
  if (!allowed.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Materialise companion placeholder rows (adults + minors) if the wizard
  // hasn't done so already. This makes the manager view consistent with the
  // booker dashboard and prevents the "1/1 complete" mirage when expected
  // guests are missing.
  const expectedAdults = Math.max(1, (booking.adults as number) ?? 1);
  const expectedMinors = Math.max(0, (booking.children as number) ?? 0);
  if (expectedAdults > 1 || expectedMinors > 0) {
    await ensureCompanionPlaceholders(admin, bookingId, expectedAdults, expectedMinors);
  }

  const { data: guests, error } = await admin
    .from("booking_guests")
    .select(
      "id, full_name, first_name, last_name, sex, birth_date, nationality, birth_place_country, residence_country, doc_type, doc_number, doc_issuing_country, is_minor, parent_guest_id, email, document_id, ai_verification_status, face_verified, face_match_score, face_verified_by, face_verified_at, extracted_fields, consent_given_at, reminder_t3_sent_at, reminder_t1_sent_at, reminder_d0_sent_at, doc_upload_token, doc_upload_token_expires_at, created_at",
    )
    .eq("booking_id", bookingId)
    .order("is_minor", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[manager guests GET]", error);
    return NextResponse.json({ error: "Failed to load manifest" }, { status: 500 });
  }

  // Aggregate 3-state check-in status for the host badge (#240).
  // Mirrors the same logic that drives the wizard's GET /api/stay
  // manifestStatus, so guest and host always agree on where the
  // booking sits in the funnel.
  //
  //   pending   = no document uploaded by any guest yet
  //   in_review = ≥1 document uploaded, compliance not (yet) confirmed
  //   complete  = compliance_submissions.success=true exists for this booking
  const { count: complianceSuccess } = await admin
    .from("compliance_submissions")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("success", true);
  const uploadedCount = (guests ?? []).filter((g) => !!g.document_id).length;
  const checkinStatus: "pending" | "in_review" | "complete" =
    (complianceSuccess ?? 0) > 0
      ? "complete"
      : uploadedCount > 0
        ? "in_review"
        : "pending";

  return NextResponse.json({ guests: guests ?? [], checkinStatus });
}
