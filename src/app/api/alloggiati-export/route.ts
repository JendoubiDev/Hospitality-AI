/**
 * GET /api/alloggiati-export?bookingId=<uuid>&format=<txt|xml|csv|json>
 *
 * Generates a compliance file for a single booking (txt/xml/json) or a
 * monthly aggregate across all bookings for the property (csv — pass
 * ?month=YYYY-MM for Cape Verde / Switzerland).
 *
 * Supported formats:
 *   txt  → Alloggiati Web fixed-width file (IT)       Content-Type: text/plain
 *   xml  → SIBA XML (PT, foreign guests only)          Content-Type: application/xml
 *   csv  → Generic register CSV (CH, Cape Verde)       Content-Type: text/csv
 *   json → Raw ComplianceBooking object (default)      Content-Type: application/json
 *
 * Returns 422 with { errors: ComplianceValidationError[] } when guests are
 * missing required fields for the requested format.  For txt/xml/csv the
 * file is still returned alongside the errors so the host can review it.
 *
 * Auth: host-only (requireAuth).  Admin client used for the data fetch so
 * RLS policies on booking_guests don't drop multi-property rows.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { generateAlloggiatiTxt } from "@/lib/compliance/alloggiati";
import { generateSibaXml } from "@/lib/compliance/siba";
import { generateRegisterCsv } from "@/lib/compliance/register-csv";
import type { ComplianceBooking, ComplianceGuest } from "@/lib/compliance/types";

// ── Data fetching ─────────────────────────────────────────────────────────────

interface DbBookingGuest {
  id: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string;
  sex: "M" | "F" | null;
  birth_date: string;
  birth_place_country: string | null;
  nationality: string;
  residence_country: string | null;
  doc_type: "passport" | "identity_card" | "drivers_license" | "residence_permit" | null;
  doc_number: string | null;
  doc_issuing_country: string | null;
  is_minor: boolean;
  created_at: string;
}

interface DbBooking {
  id: string;
  booking_ref: string;
  check_in: string;
  check_out: string;
  rooms: {
    properties: {
      id: string;
      name: string;
      address: string;
      settings: Record<string, unknown> | null;
    };
  };
  booking_guests: DbBookingGuest[];
}

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(checkIn);
  const b = new Date(checkOut);
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / 86_400_000));
}

function dbGuestToCompliance(guest: DbBookingGuest, isLead: boolean): ComplianceGuest {
  // Derive first_name / last_name from full_name when the split columns are
  // not yet populated (older booking_guests rows from migration 065).
  let firstName = guest.first_name ?? "";
  let lastName = guest.last_name ?? "";
  if (!firstName && !lastName && guest.full_name) {
    const parts = guest.full_name.trim().split(/\s+/);
    lastName = parts.pop() ?? "";
    firstName = parts.join(" ");
  }

  return {
    firstName,
    lastName,
    sex: guest.sex ?? ("" as "M" | "F"),
    birthDate: guest.birth_date,
    birthCountry: guest.birth_place_country ?? guest.nationality,
    nationality: guest.nationality,
    residenceCountry: guest.residence_country ?? guest.nationality,
    docType: guest.doc_type ?? ("passport" as const),
    docNumber: guest.doc_number ?? "",
    docIssuingCountry: guest.doc_issuing_country ?? guest.nationality,
    isMinor: guest.is_minor,
    isLeadGuest: isLead,
  };
}

async function fetchSingleBooking(
  bookingId: string,
  ownedPropertyIds: string[]
): Promise<ComplianceBooking | null> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("bookings")
    .select(
      `id, booking_ref, check_in, check_out,
       rooms!inner(
         properties!inner(id, name, address, settings)
       ),
       booking_guests(
         id, first_name, last_name, full_name, sex,
         birth_date, birth_place_country, nationality,
         residence_country, doc_type, doc_number,
         doc_issuing_country, is_minor, created_at
       )`
    )
    .eq("id", bookingId)
    .in("rooms.properties.id", ownedPropertyIds)
    .single();

  if (error || !data) return null;

  const booking = data as unknown as DbBooking;
  const property = booking.rooms.properties;
  const settings = property.settings ?? {};
  const propertyCountry =
    (settings.country as string | undefined) ??
    (settings.address_country as string | undefined) ??
    "IT";

  // Sort: adults first (not is_minor), then minors, preserving creation order.
  const sorted = [...(booking.booking_guests ?? [])].sort((a, b) => {
    if (a.is_minor !== b.is_minor) return a.is_minor ? 1 : -1;
    return a.created_at < b.created_at ? -1 : 1;
  });

  const guests: ComplianceGuest[] = sorted.map((g, i) =>
    dbGuestToCompliance(g, i === 0)
  );

  return {
    bookingRef: booking.booking_ref,
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    nights: nightsBetween(booking.check_in, booking.check_out),
    propertyName: property.name,
    propertyAddress: property.address ?? "",
    guests,
  };
}

async function fetchMonthlyBookings(
  month: string, // YYYY-MM
  ownedPropertyIds: string[]
): Promise<ComplianceBooking[]> {
  const admin = createAdminClient();
  const startDate = `${month}-01`;
  // End of month: use start of next month for exclusive upper bound.
  const [y, m] = month.split("-").map(Number);
  const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;

  const { data, error } = await admin
    .from("bookings")
    .select(
      `id, booking_ref, check_in, check_out,
       rooms!inner(
         properties!inner(id, name, address, settings)
       ),
       booking_guests(
         id, first_name, last_name, full_name, sex,
         birth_date, birth_place_country, nationality,
         residence_country, doc_type, doc_number,
         doc_issuing_country, is_minor, created_at
       )`
    )
    .in("rooms.properties.id", ownedPropertyIds)
    .gte("check_in", startDate)
    .lt("check_in", nextMonth)
    .order("check_in", { ascending: true });

  if (error || !data) return [];

  return (data as unknown as DbBooking[]).map((booking) => {
    const property = booking.rooms.properties;
    const sorted = [...(booking.booking_guests ?? [])].sort((a, b) => {
      if (a.is_minor !== b.is_minor) return a.is_minor ? 1 : -1;
      return a.created_at < b.created_at ? -1 : 1;
    });
    const guests: ComplianceGuest[] = sorted.map((g, i) =>
      dbGuestToCompliance(g, i === 0)
    );
    return {
      bookingRef: booking.booking_ref,
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      nights: nightsBetween(booking.check_in, booking.check_out),
      propertyName: property.name,
      propertyAddress: property.address ?? "",
      guests,
    };
  });
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "No property found" }, { status: 404 });
    }

    const searchParams = request.nextUrl.searchParams;
    const format = (searchParams.get("format") ?? "json").toLowerCase();
    const bookingId = searchParams.get("bookingId");
    const month = searchParams.get("month"); // YYYY-MM, used for csv aggregate

    if (!["txt", "xml", "csv", "json"].includes(format)) {
      return NextResponse.json(
        { error: "Invalid format. Supported: txt, xml, csv, json" },
        { status: 400 }
      );
    }

    // CSV supports monthly aggregate (no bookingId required); all other
    // formats require a specific bookingId.
    if (format !== "csv" && !bookingId) {
      return NextResponse.json(
        { error: "bookingId is required for this format" },
        { status: 400 }
      );
    }

    // ── JSON ──────────────────────────────────────────────────────────────────
    if (format === "json") {
      const compBooking = await fetchSingleBooking(bookingId!, ownedIds);
      if (!compBooking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      return NextResponse.json(compBooking);
    }

    // ── TXT (Alloggiati Web) ──────────────────────────────────────────────────
    if (format === "txt") {
      const compBooking = await fetchSingleBooking(bookingId!, ownedIds);
      if (!compBooking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      // Guard: Italian-born guests require an ISTAT comune code that is not
      // yet collected. The portal silently rejects records with birthCommune
      // "0000" for IT nationals, so fail fast with a clear error rather than
      // produce a file that will be rejected on upload.
      const itBornGuests = compBooking.guests.filter(
        (g) => (g.birthCountry ?? "").toUpperCase() === "IT"
      );
      if (itBornGuests.length > 0) {
        return NextResponse.json(
          {
            error:
              "Italian-born guests require an ISTAT comune code (birthCommune), which is not yet supported. Please submit these guests manually via the Alloggiati Web portal.",
            guests: itBornGuests.map((g) => `${g.firstName} ${g.lastName}`.trim()),
          },
          { status: 422 }
        );
      }



      const { content, errors } = generateAlloggiatiTxt(compBooking);
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const filename = `alloggiati-${today}.txt`;

      // Return as octet-stream (latin1 bytes) — not UTF-8 text.
      // Pass as Uint8Array: NextResponse BodyInit doesn't include Buffer directly.
      const response = new NextResponse(new Uint8Array(content), {
        status: errors.length > 0 ? 422 : 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${filename}"`,
          ...(errors.length > 0
            ? { "X-Compliance-Errors": JSON.stringify(errors) }
            : {}),
        },
      });

      return response;
    }

    // ── XML (SIBA) ────────────────────────────────────────────────────────────
    if (format === "xml") {
      const compBooking = await fetchSingleBooking(bookingId!, ownedIds);
      if (!compBooking) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }

      const { content, errors } = generateSibaXml(compBooking);
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const filename = `siba-${today}.xml`;

      return new NextResponse(content, {
        status: errors.length > 0 ? 422 : 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          ...(errors.length > 0
            ? { "X-Compliance-Errors": JSON.stringify(errors) }
            : {}),
        },
      });
    }

    // ── CSV (Kurtaxe / Cape Verde monthly) ────────────────────────────────────
    // format === "csv"
    let compBookings: ComplianceBooking[];

    if (bookingId) {
      // Single-booking CSV
      const single = await fetchSingleBooking(bookingId, ownedIds);
      compBookings = single ? [single] : [];
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      compBookings = await fetchMonthlyBookings(month, ownedIds);
    } else {
      return NextResponse.json(
        { error: "csv format requires bookingId or ?month=YYYY-MM" },
        { status: 400 }
      );
    }

    if (compBookings.length === 0) {
      return NextResponse.json({ error: "No bookings found" }, { status: 404 });
    }

    const csvContent = generateRegisterCsv(compBookings);
    const label = month ?? new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const filename = `register-${label}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("[api/alloggiati-export GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
