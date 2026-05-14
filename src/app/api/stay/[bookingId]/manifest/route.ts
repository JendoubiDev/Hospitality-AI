import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";

/**
 * Guest-facing manifest endpoint.
 *
 * Auth: HMAC stay-portal token in `?token=…` query string (same scheme as
 *   `/api/stay/[bookingId]` GET). No Supabase session — the guest is
 *   anonymous, the token IS the auth.
 *
 * Behaviour: upsert all `booking_guests` rows for the booking from the
 *   submitted manifest. Adult rows need full TULPS/Alloggiati fields;
 *   minors only need name + DOB + nationality. Rows are matched by `id`
 *   when present (edit); missing `id` means create a fresh row.
 *
 * This replaces collection at booking time (the old `guest-list` step in
 *   the booking widget) — see epic #216.
 */

const guestRowSchema = z.object({
  id: z.string().uuid().optional(),
  isMinor: z.boolean(),
  email: z.string().email().max(254).nullish(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD"),
  nationality: z.string().length(2, "ISO-3166-1 alpha-2"),
  // Adult-only fields. Schema accepts empty string for minor rows; the
  // per-row completeness check below enforces presence for adults.
  sex: z.enum(["M", "F", ""]).optional(),
  birthPlaceCountry: z.string().max(2).optional(),
  residenceCountry: z.string().max(2).optional(),
  docType: z
    .enum(["passport", "identity_card", "drivers_license", "residence_permit", ""])
    .optional(),
  docNumber: z.string().max(50).optional(),
  docIssuingCountry: z.string().max(2).optional(),
});

const bodySchema = z.object({
  guests: z.array(guestRowSchema).min(1).max(20),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  try {
    const { bookingId } = await params;

    const token = request.nextUrl.searchParams.get("token");
    if (!token || !validateGuideToken(bookingId, token)) {
      return NextResponse.json(
        { error: "Invalid or expired stay portal link" },
        { status: 401 },
      );
    }

    const raw = await request.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid manifest payload" },
        { status: 400 },
      );
    }

    // Adult rows must include the full compliance set. Reject the whole
    // submission if any adult is incomplete — the UI surfaces the missing
    // fields, so a partial PATCH would mask the gap.
    for (const g of parsed.data.guests) {
      if (g.isMinor) continue;
      if (!g.sex || !g.birthPlaceCountry || !g.residenceCountry) {
        return NextResponse.json(
          { error: "Adult guests need sex + birth/residence country" },
          { status: 400 },
        );
      }
      if (!g.docType || !g.docNumber || !g.docIssuingCountry) {
        return NextResponse.json(
          { error: "Adult guests need doc type, number, and issuing country" },
          { status: 400 },
        );
      }
    }

    const admin = createAdminClient();

    // Confirm the booking exists and is in a state where manifest edits
    // make sense (no point letting a guest edit a done/cancelled stay).
    const { data: booking, error: bookingErr } = await admin
      .from("bookings")
      .select("id, checkin_status, adults, children")
      .eq("id", bookingId)
      .single();
    if (bookingErr || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    const status = (booking.checkin_status as string) ?? "pending";
    if (status === "done" || status === "cancelled" || status === "no_show") {
      return NextResponse.json(
        { error: "Check-in already closed for this booking" },
        { status: 409 },
      );
    }

    // Pre-load existing rows so we know which submitted ids are valid and
    // which we'd be creating fresh. Anything submitted with an id that
    // doesn't belong to this booking is rejected — protects against a
    // tampered payload that targets another booking's rows.
    const { data: existingRows } = await admin
      .from("booking_guests")
      .select("id")
      .eq("booking_id", bookingId);
    const validIds = new Set((existingRows ?? []).map((r) => r.id as string));

    type UpsertRow = {
      id?: string;
      booking_id: string;
      full_name: string;
      first_name: string;
      last_name: string;
      birth_date: string;
      nationality: string;
      is_minor: boolean;
      email: string | null;
      sex: string | null;
      birth_place_country: string | null;
      residence_country: string | null;
      doc_type: string | null;
      doc_number: string | null;
      doc_issuing_country: string | null;
    };
    const toUpsert: UpsertRow[] = [];
    for (const g of parsed.data.guests) {
      if (g.id && !validIds.has(g.id)) {
        return NextResponse.json(
          { error: "Manifest references unknown guest row" },
          { status: 400 },
        );
      }
      toUpsert.push({
        ...(g.id ? { id: g.id } : {}),
        booking_id: bookingId,
        full_name: `${g.firstName} ${g.lastName}`.trim(),
        first_name: g.firstName,
        last_name: g.lastName,
        birth_date: g.birthDate,
        nationality: g.nationality.toUpperCase(),
        is_minor: g.isMinor,
        email: g.isMinor ? null : (g.email ?? null),
        sex: g.isMinor ? null : (g.sex || null),
        birth_place_country: g.isMinor ? null : (g.birthPlaceCountry?.toUpperCase() || null),
        residence_country: g.isMinor ? null : (g.residenceCountry?.toUpperCase() || null),
        doc_type: g.isMinor ? null : (g.docType || null),
        doc_number: g.isMinor ? null : (g.docNumber || null),
        doc_issuing_country: g.isMinor ? null : (g.docIssuingCountry?.toUpperCase() || null),
      });
    }

    const { error: upsertErr } = await admin
      .from("booking_guests")
      .upsert(toUpsert, { onConflict: "id" });
    if (upsertErr) {
      console.error("[stay/manifest PATCH] upsert failed:", upsertErr);
      return NextResponse.json({ error: "Save failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, count: toUpsert.length });
  } catch (err) {
    console.error("[stay/manifest PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
