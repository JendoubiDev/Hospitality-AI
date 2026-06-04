import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params;

    // Reuse the same HMAC booking-level token as /api/guide — same secret,
    // same signing scheme, just bound to a different path (/stay vs /guide).
    const token = request.nextUrl.searchParams.get("token");
    if (!token || !validateGuideToken(bookingId, token)) {
      return NextResponse.json(
        { error: "Invalid or expired stay portal link" },
        { status: 401 },
      );
    }

    const supabase = createAdminClient();

    // Booking with room + guest (booker)
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(
        "*, rooms(id, name, type, property_id, photos, access_info), guests(id, name, email)",
      )
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const room = booking.rooms as {
      id: string;
      name: string;
      type: string;
      property_id: string;
      photos: string[];
      access_info: { code?: string; instructions?: string; photos?: string[] } | null;
    } | null;

    const propertyId = room?.property_id;
    if (!propertyId) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Property with access_info (migration 073 column)
    const { data: property } = await supabase
      .from("properties")
      .select("name, address, settings, photos, access_info")
      .eq("id", propertyId)
      .single();

    const settings = (property?.settings || {}) as Record<string, unknown>;
    const guest = booking.guests as { id: string; name: string; email: string } | null;

    // Access code gate: only expose if access_info_sent_at IS NOT NULL.
    // Per-room override (Issue #215): room.access_info takes priority.
    const accessInfoSentAt: string | null = booking.access_info_sent_at ?? null;
    const rawAccessInfo = (
      room?.access_info ?? property?.access_info ?? null
    ) as { code?: string; instructions?: string; photos?: string[] } | null;

    const accessCode: string | null =
      accessInfoSentAt && rawAccessInfo?.code ? rawAccessInfo.code : null;
    const accessInstructions: string | null =
      accessInfoSentAt && rawAccessInfo?.instructions
        ? rawAccessInfo.instructions
        : null;

    // Edit-window lock (#241): once any compliance submission has succeeded
    // for this booking, the guest can no longer edit via the wizard. The
    // manifest PATCH endpoint enforces the same rule server-side.
    const { count: complianceSuccessCount } = await supabase
      .from("compliance_submissions")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", bookingId)
      .eq("success", true);
    const complianceLocked = (complianceSuccessCount ?? 0) > 0;

    // Manifest state — find the booker's booking_guests row (first adult,
    // preferring the row whose email matches the CRM guest).
    let manifestStatus: "not_started" | "partial" | "complete" = "not_started";
    // Wizard entry point: /stay/[id]/check-in is the doc-driven flow with
    // AI extraction + selfie + de visu face-match. It satisfies IT TULPS
    // Art. 109 (the inline manual-entry form did not — it had no
    // document upload or face verification). Token is forwarded as-is so
    // the same HMAC validates both portal and wizard requests.
    const manifestLink = complianceLocked
      ? null
      : `/stay/${bookingId}/check-in?token=${encodeURIComponent(token)}`;

    const bookerEmail = guest?.email ?? null;

    // Fetch ALL guests (adults + minors) for the portal manifest form.
    const { data: allGuests } = await supabase
      .from("booking_guests")
      .select(
        "id, is_minor, email, full_name, first_name, last_name, sex, birth_date, nationality, birth_place_country, residence_country, doc_type, doc_number, doc_issuing_country, parent_guest_id, document_id",
      )
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: true });

    const manifestGuests = (allGuests ?? []).map((g) => ({
      id: g.id as string,
      isMinor: !!g.is_minor,
      email: (g.email as string) ?? "",
      fullName: (g.full_name as string) ?? "",
      firstName: (g.first_name as string) ?? "",
      lastName: (g.last_name as string) ?? "",
      sex: (g.sex as string) ?? "",
      birthDate: (g.birth_date as string) ?? "",
      nationality: (g.nationality as string) ?? "",
      birthPlaceCountry: (g.birth_place_country as string) ?? "",
      residenceCountry: (g.residence_country as string) ?? "",
      docType: (g.doc_type as string) ?? "",
      docNumber: (g.doc_number as string) ?? "",
      docIssuingCountry: (g.doc_issuing_country as string) ?? "",
      parentGuestId: (g.parent_guest_id as string) ?? null,
      documentId: (g.document_id as string) ?? null,
    }));

    // v2 spec: 3-state status based on document uploads + compliance submissions.
    //   pending   = no guest has uploaded a document yet
    //   in_review = ≥1 document uploaded; compliance not yet fully submitted
    //   complete  = compliance_submissions.success=true (already fetched as complianceLocked)
    const expectedHeadcount =
      ((booking.adults as number) ?? 1) + ((booking.children as number) ?? 0);
    const uploadedCount = manifestGuests.filter((g) => !!g.documentId).length;
    if (complianceLocked) {
      manifestStatus = "complete";
    } else if (uploadedCount > 0) {
      manifestStatus = "partial"; // "in_review" — kept as "partial" for back-compat with existing clients
    } else {
      manifestStatus = "not_started"; // "pending"
    }

    void bookerEmail; // Reserved for future "highlight my row" UX in the portal form.


    const checkIn: string = booking.check_in;
    const checkOut: string = booking.check_out;
    const nights = Math.round(
      (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000,
    );

    // Wi-Fi — mirror the /api/guide gate: only after check-in date
    const today = new Date().toISOString().split("T")[0];
    const checkedIn = checkIn <= today;

    return NextResponse.json({
      bookingRef: booking.booking_ref ?? (bookingId as string).slice(0, 8).toUpperCase(),
      checkIn,
      checkOut,
      nights,
      guestName: guest?.name || "Guest",
      roomName: room?.name || "Room",
      propertyName: property?.name || "Property",
      propertyAddress: property?.address || "",
      brandColor:
        typeof settings.brandColor === "string" ? settings.brandColor : null,
      logoUrl: typeof settings.logoUrl === "string" ? settings.logoUrl : null,

      // Check-in state
      checkinStatus: (booking.checkin_status ?? "pending") as
        | "pending"
        | "ready"
        | "done"
        | "no_show"
        | "cancelled",
      accessInfoSentAt,
      accessCode,
      accessInstructions,
      accessPhotos: accessInfoSentAt ? (rawAccessInfo?.photos ?? []) : [],

      // Manifest state
      manifestStatus,
      manifestLink,
      manifestGuests,
      expectedHeadcount,
      complianceLocked,
      // Pre-check-in completion state (not the same as complianceLocked, which
      // tracks the Alloggiati Web submission — precheckinCompleted just means
      // the guest finished the wizard. The wizard shows a "already completed"
      // screen instead of restarting from upload when this is true.
      precheckinCompleted: booking.precheckin_completed_at != null,
      precheckinCompletedAt: (booking.precheckin_completed_at as string | null) ?? null,

      // Stay info
      wifiName: checkedIn ? ((settings.wifiName as string) ?? null) : null,
      wifiPassword: checkedIn
        ? ((settings.wifiPassword as string) ?? null)
        : null,
      houseRules: (settings.houseRules as string) ?? null,
      localTips: (settings.localTips as string) ?? null,
      checkInTime: (settings.checkInTime as string) ?? "15:00",
      checkOutTime: (settings.checkOutTime as string) ?? "11:00",
      hostPhone: (settings.hostPhone as string) ?? null,
      emergencyContact: (settings.emergencyContact as string) ?? null,
    });
  } catch (err) {
    console.error("[api/stay GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
