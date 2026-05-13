import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

/**
 * GET /api/manager/bookings/[id]/alloggiati-export
 *
 * Returns a CSV file the host can use to populate the Alloggiati Web
 * portal (Polizia di Stato — Italian guest registration). This is NOT
 * yet the official fixed-width .txt format the portal accepts directly
 * — that's a future iteration. For v1 we expose a clean CSV with
 * semantic column headers so the host can copy-paste each row into the
 * portal's web form, or use it as audit-ready evidence.
 *
 * Columns (Italian labels for direct match to portal field names):
 *   - tipo_alloggiato — derived: "16" capofamiglia (booker, party > 1),
 *     "20" ospite_singolo (booker, party = 1), "18" famigliare (additional)
 *   - data_arrivo — booking.check_in (DD/MM/YYYY)
 *   - numero_giorni — booking duration in days
 *   - cognome / nome — split from full_name (last token = surname)
 *   - data_nascita — guest.birth_date (DD/MM/YYYY)
 *   - comune_nascita / stato_nascita — guest.birth_place / nationality
 *   - cittadinanza — guest.nationality
 *   - tipo_documento / numero_documento / luogo_rilascio — populated
 *     when guest_documents has the AI-extracted fields, blank
 *     otherwise (host fills manually)
 *
 * The Alloggiati .txt fixed-width export is a follow-up issue (#TBD)
 * once we have ISTAT comune codes wired up.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id: bookingId } = await params;

  const admin = createAdminClient();

  // Ownership check (same shape as the other manager routes here).
  const { data: booking } = await admin
    .from("bookings")
    .select("id, booking_ref, check_in, check_out, rooms(property_id)")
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

  const { data: guests } = await admin
    .from("booking_guests")
    .select(
      "id, full_name, birth_date, birth_place, nationality, is_minor, parent_guest_id, document_id, guest_documents(doc_type, doc_number)",
    )
    .eq("booking_id", bookingId)
    .order("is_minor", { ascending: true })
    .order("created_at", { ascending: true });

  const checkIn = new Date(booking.check_in as string);
  const checkOut = new Date(booking.check_out as string);
  const days = Math.max(
    1,
    Math.round((checkOut.getTime() - checkIn.getTime()) / 86400000),
  );

  const rows = (guests ?? []).map((g, i) => {
    const isBooker = i === 0;
    const totalGuests = (guests ?? []).length;
    // Polizia tipo_alloggiato codes (Allegato A "tabella tipi alloggiati"):
    //   16 = capofamiglia      → booker when party > 1 and travelling as family
    //   17 = capogruppo        → not used (would need group-vs-family flag)
    //   18 = famigliare        → additional guest when booker is capofamiglia
    //   19 = membro gruppo     → not used (mirrors capogruppo)
    //   20 = ospite singolo    → booker when alone
    // Previous version used "17" for singolo which Polizia rejects on submit.
    const tipo =
      totalGuests === 1 ? "20" : isBooker ? "16" : "18";

    const nameParts = (g.full_name as string).trim().split(/\s+/);
    const cognome = nameParts.length > 1 ? nameParts.slice(-1).join(" ") : "";
    const nome = nameParts.length > 1
      ? nameParts.slice(0, -1).join(" ")
      : (g.full_name as string);

    const docRel = g.guest_documents as
      | { doc_type?: string; doc_number?: string }
      | { doc_type?: string; doc_number?: string }[]
      | null;
    const doc = Array.isArray(docRel) ? docRel[0] : docRel;

    return {
      tipo_alloggiato: tipo,
      data_arrivo: formatItalianDate(checkIn),
      numero_giorni: String(days),
      cognome,
      nome,
      data_nascita: formatItalianDate(new Date(g.birth_date as string)),
      comune_nascita: (g.birth_place as string) ?? "",
      stato_nascita: (g.nationality as string) ?? "",
      cittadinanza: (g.nationality as string) ?? "",
      tipo_documento: doc?.doc_type ?? "",
      numero_documento: doc?.doc_number ?? "",
      luogo_rilascio: "",
    };
  });

  const csv = toCsv(rows);
  const filename = `alloggiati-${booking.booking_ref ?? bookingId}-${booking.check_in}.csv`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}

function formatItalianDate(d: Date): string {
  if (isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function toCsv(rows: Record<string, string>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v: string) => {
    if (v.includes(",") || v.includes('"') || v.includes("\n")) {
      return `"${v.replace(/"/g, '""')}"`;
    }
    return v;
  };
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h] ?? "")).join(",")),
  ];
  return lines.join("\n") + "\n";
}
