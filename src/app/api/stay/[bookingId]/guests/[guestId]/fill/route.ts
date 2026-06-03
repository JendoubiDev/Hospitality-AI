import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";

const guestFieldsSchema = z.object({
  firstName: z.string().min(1).max(200),
  lastName: z.string().min(1).max(200),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  nationality: z.string().length(2),
  sex: z.enum(["M", "F"]).optional(),
  birthPlaceCountry: z.string().length(2).optional(),
  residenceCountry: z.string().length(2).optional(),
  docType: z
    .enum(["passport", "identity_card", "drivers_license", "residence_permit"])
    .optional(),
  docNumber: z.string().max(50).optional(),
  docIssuingCountry: z.string().length(2).optional(),
});

const bodySchema = z.object({
  guest: guestFieldsSchema,
  disclaimerAccepted: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string; guestId: string }> },
) {
  const { bookingId, guestId } = await params;

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json(
      { error: "Invalid or expired stay portal link" },
      { status: 401 },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 },
    );
  }
  const { guest, disclaimerAccepted } = parsed.data;

  const admin = createAdminClient();

  const { data: target } = await admin
    .from("booking_guests")
    .select("id, booking_id, is_minor, submitted_by")
    .eq("id", guestId)
    .maybeSingle();
  if (!target || target.booking_id !== bookingId) {
    return NextResponse.json(
      { error: "Guest not found in this booking" },
      { status: 404 },
    );
  }
  // Re-submits are allowed (edit flow) — the booker can correct typos or
  // update fields until compliance is filed. last-write-wins on the row;
  // every attempt is recorded in audit_logs for the adult disclaimer trail.

  const isMinor = !!target.is_minor;

  if (!isMinor && disclaimerAccepted !== true) {
    return NextResponse.json(
      {
        error: "disclaimerAccepted is required when filling an adult companion",
      },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const submittedBy = isMinor ? "booker_minor" : "booker";

  const update: Record<string, unknown> = {
    first_name: guest.firstName,
    last_name: guest.lastName,
    full_name: `${guest.firstName} ${guest.lastName}`.trim(),
    birth_date: guest.birthDate,
    nationality: guest.nationality.toUpperCase(),
    sex: guest.sex ?? null,
    birth_place_country: guest.birthPlaceCountry?.toUpperCase() ?? null,
    residence_country: guest.residenceCountry?.toUpperCase() ?? null,
    doc_type: isMinor ? null : guest.docType ?? null,
    doc_number: isMinor ? null : guest.docNumber ?? null,
    doc_issuing_country: isMinor
      ? null
      : guest.docIssuingCountry?.toUpperCase() ?? null,
    submitted_by: submittedBy,
    consent_given_at: now,
  };
  if (!isMinor) {
    update.manual_consent_at = now;
  }

  const { error: updateErr } = await admin
    .from("booking_guests")
    .update(update)
    .eq("id", guestId);
  if (updateErr) {
    console.error("[stay guests fill] update failed", updateErr);
    return NextResponse.json(
      { error: "Could not save guest" },
      { status: 500 },
    );
  }

  // Audit log — disclaimer trail for the manual adult path. Skipped for
  // minors (parental authority is implicit; data still tracked on the row).
  // The audit_logs table uses (action, resource_type, resource_id, ip,
  // metadata) — adapted from the spec's (event, target_id) shape.
  if (!isMinor) {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
    const ua = request.headers.get("user-agent") ?? "unknown";
    await admin.from("audit_logs").insert({
      action: "guest.compiled_by_booker",
      resource_type: "booking_guest",
      resource_id: guestId,
      ip,
      metadata: {
        booking_id: bookingId,
        user_agent: ua,
        disclaimer_text_version: "v1",
      },
    });
  }

  return NextResponse.json({ ok: true, submittedBy });
}
