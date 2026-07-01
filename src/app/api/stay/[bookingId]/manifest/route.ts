import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { notifyHostGuestPreCheckinComplete } from "@/lib/push/notify-host";
import { sendBookerCheckinConfirmation } from "@/lib/email/booker-checkin-confirmation";
import { generateGuideToken } from "@/lib/guide-token";
import { serverFaceFields, firstUnknownDocumentId } from "./verification";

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
 *
 * Security: face_verified is server-only. It is written exclusively by
 *   /api/stay/[bookingId]/extract-doc after running AWS Rekognition +
 *   Claude Vision. The manifest PATCH never touches face_verified —
 *   accepting client-supplied verdicts would be compliance fraud against
 *   TULPS Art. 109.
 */

// All fields optional so the portal can autosave on every keystroke
// without rejecting partial rows. Authoritative completeness check
// lives in /api/cron/access-info-send (the gate that releases the
// access code) — surfacing the gap on PATCH would block save and
// kill the autosave UX.
const guestRowSchema = z.object({
  id: z.string().uuid().optional(),
  isMinor: z.boolean(),
  email: z.string().email().max(254).nullish().or(z.literal("")),
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD")
    .or(z.literal(""))
    .optional(),
  // Require exactly 2 uppercase letters when present — rejects 1-char values
  // that would fail the DB CHECK constraint and cause 500s on autosave.
  nationality: z
    .string()
    .regex(/^[A-Z]{2}$|^$/, "nationality must be ISO-2 country code")
    .optional(),
  sex: z.enum(["M", "F", ""]).optional(),
  birthPlaceCountry: z.string().max(2).optional(),
  residenceCountry: z.string().max(2).optional(),
  docType: z
    .enum(["passport", "identity_card", "drivers_license", "residence_permit", ""])
    .optional(),
  docNumber: z.string().max(50).optional(),
  docIssuingCountry: z.string().max(2).optional(),
  extractedFields: z.record(z.string(), z.unknown()).optional(), // AI extraction snapshot for audit
  documentId: z.string().uuid().optional(),          // links guest_documents row
  // NOTE: face/liveness scores are deliberately NOT accepted from the client.
  // face_verified is a TULPS compliance gate, so it must be derived server-side
  // from the extract-doc snapshot on guest_documents.ai_result, looked up by
  // documentId — never from the request body (#303). Any score keys the wizard
  // still sends are stripped by Zod.
});

const bodySchema = z.object({
  guests: z.array(guestRowSchema).min(1).max(20),
  // Step 4 consent sends final=true exactly once when the guest hits
  // "Submit". Autosave keystrokes omit it. This is the signal we use
  // to fire the "pre-check-in complete" host push (and stamp
  // bookings.precheckin_completed_at so we never double-fire).
  final: z.boolean().optional(),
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

    // 60 writes per minute per booking — enough for autosave UX without
    // allowing bulk data harvest.
    const rl = await rateLimit(`manifest:${bookingId}`, 60, 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const raw = await request.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid manifest payload" },
        { status: 400 },
      );
    }

    // No completeness enforcement here — the autosave path on the portal
    // calls this endpoint on every keystroke, so blocking incomplete
    // submissions would kill the autosave UX. The cron in
    // /api/cron/access-info-send is the authoritative gate; this
    // endpoint just persists whatever the guest has typed so far so
    // the booker's friends opening the same link see the partial state.

    const admin = createAdminClient();

    // Confirm the booking exists and is in a state where manifest edits
    // make sense (no point letting a guest edit a done/cancelled stay).
    const { data: booking, error: bookingErr } = await admin
      .from("bookings")
      .select(
        "id, booking_ref, check_in, checkin_status, adults, children, precheckin_completed_at, guests(name, email, language), rooms(property_id)",
      )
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

    // Edit-window lock (#241): once compliance has been successfully submitted
    // to the authority (Alloggiati Web / ROS 1000), the guest data is legally
    // registered — block further edits via the wizard. Only the host can edit
    // post-submission (triggering a re-submission flow).
    const { count: lockCount } = await admin
      .from("compliance_submissions")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", bookingId)
      .eq("success", true);
    if ((lockCount ?? 0) > 0) {
      return NextResponse.json(
        { error: "Compliance already submitted — contact your host to make changes" },
        { status: 409 },
      );
    }

    // Cap headcount to prevent a malicious guest from inflating the compliance
    // submission with phantom rows. Cap is exact (= booking headcount), with a
    // floor of 1 so legacy bookings where adults is null can still submit the
    // primary guest's row.
    const expectedHeadcount = (booking.adults as number ?? 1) + (booking.children as number ?? 0);
    const maxAllowed = Math.max(expectedHeadcount, 1);
    if (parsed.data.guests.length > maxAllowed) {
      return NextResponse.json(
        { error: `Too many guests — booking is for ${maxAllowed}` },
        { status: 400 },
      );
    }

    // Pre-load existing rows so we know which submitted ids are valid and
    // which we'd be creating fresh. Anything submitted with an id that
    // doesn't belong to this booking is rejected — protects against a
    // tampered payload that targets another booking's rows.
    const { data: existingRows } = await admin
      .from("booking_guests")
      .select("id, full_name, birth_date")
      .eq("booking_id", bookingId);
    const validIds = new Set((existingRows ?? []).map((r) => r.id as string));

    // Resolve every submitted documentId against THIS booking's
    // guest_documents rows. extract-doc is the only writer of those rows and
    // stamps the authoritative biometric snapshot on each (`ai_result`).
    //   - A documentId not found here is forged or cross-booking → reject,
    //     so it can never satisfy the `document_id IS NULL` finalisation gate
    //     with a junk UUID (#285).
    //   - The matched row's ai_result is the ONLY source for face_verified,
    //     so a client cannot forge a "pass" verdict (#303).
    const requestedDocIds = parsed.data.guests.map((g) => g.documentId);
    const docSnapshots = new Map<string, unknown>();
    const knownDocIds = [...new Set(requestedDocIds.filter((id): id is string => !!id))];
    if (knownDocIds.length > 0) {
      const { data: docRows } = await admin
        .from("guest_documents")
        .select("id, ai_result")
        .eq("booking_id", bookingId)
        .in("id", knownDocIds);
      for (const d of docRows ?? []) docSnapshots.set(d.id as string, d.ai_result);
    }
    const forgedId = firstUnknownDocumentId(requestedDocIds, new Set(docSnapshots.keys()));
    if (forgedId) {
      return NextResponse.json(
        { error: "Unknown document reference" },
        { status: 403 },
      );
    }

    // Build a partial patch per row. The DB has NOT NULL on full_name,
    // birth_date, nationality (and is_minor), so brand-new rows can only
    // be inserted once those are populated. Existing rows accept partial
    // updates (only the keys we send move). Totally-empty new rows
    // (every editable field blank) are silently skipped.
    //
    // Autosave guard: only write a field to the patch when the submitted
    // value is a non-empty string. This prevents autosave sending firstName=""
    // from overwriting a valid AI-extracted first_name with null.
    type RowPatch = Record<string, unknown> & { booking_id: string };
    const inserts: RowPatch[] = [];
    const updates: { id: string; patch: Record<string, unknown> }[] = [];

    for (const g of parsed.data.guests) {
      if (g.id && !validIds.has(g.id)) {
        return NextResponse.json(
          { error: "Manifest references unknown guest row" },
          { status: 400 },
        );
      }

      const patch: Record<string, unknown> = {
        is_minor: g.isMinor,
      };
      // Only overwrite text fields when the submitted value is non-empty —
      // prevents autosave blanks from nulling out AI-extracted data.
      if (g.firstName) patch.first_name = g.firstName;
      if (g.lastName) patch.last_name = g.lastName;
      if (g.firstName || g.lastName) {
        const fullName = `${g.firstName ?? ""} ${g.lastName ?? ""}`.trim();
        if (fullName) patch.full_name = fullName;
      }
      if (g.birthDate) patch.birth_date = g.birthDate;
      if (g.nationality) patch.nationality = g.nationality.toUpperCase();
      if (g.email !== undefined) patch.email = g.isMinor ? null : (g.email || null);
      if (g.sex) patch.sex = g.isMinor ? null : g.sex;
      if (g.birthPlaceCountry) patch.birth_place_country = g.isMinor ? null : g.birthPlaceCountry.toUpperCase();
      if (g.residenceCountry) patch.residence_country = g.isMinor ? null : g.residenceCountry.toUpperCase();
      if (g.docType) patch.doc_type = g.isMinor ? null : g.docType;
      if (g.docNumber) patch.doc_number = g.isMinor ? null : g.docNumber;
      if (g.docIssuingCountry) patch.doc_issuing_country = g.isMinor ? null : g.docIssuingCountry.toUpperCase();
      // Wizard v2: persist AI extraction snapshot + document link in the same
      // PATCH that saves the user-validated fields (single round-trip).
      if (g.extractedFields !== undefined) patch.extracted_fields = g.extractedFields;
      // documentId was validated above against this booking's guest_documents.
      // Both the link AND the biometric verdict come from that server row —
      // extract-doc is the only writer, so the client cannot forge a document
      // reference (#285) or a "pass" face_verified (#303).
      const faceFields =
        g.documentId !== undefined
          ? serverFaceFields(docSnapshots.get(g.documentId), new Date().toISOString())
          : {};
      if (g.documentId !== undefined) patch.document_id = g.documentId;
      Object.assign(patch, faceFields);

      // Wizard retry / page-refresh: guest submitted without an id but a row
      // already exists. Match by full_name + birth_date and promote to UPDATE
      // so we never hit the unique constraint on (booking_id, lower(full_name), birth_date).
      if (!g.id && g.firstName && g.lastName && g.birthDate) {
        const needle = `${g.firstName} ${g.lastName}`.trim().toLowerCase();
        const match = (existingRows ?? []).find(
          (r) =>
            r.birth_date === g.birthDate &&
            (r.full_name as string | null)?.toLowerCase() === needle,
        );
        if (match) g.id = match.id as string;
      }

      if (g.id) {
        updates.push({ id: g.id, patch });
        continue;
      }

      // New row: needs the NOT NULL trio populated to insert. Skip
      // totally-empty rows so autosave doesn't litter the table.
      if (!g.firstName || !g.lastName || !g.birthDate || !g.nationality) continue;
      inserts.push({
        booking_id: bookingId,
        full_name: `${g.firstName} ${g.lastName}`.trim(),
        first_name: g.firstName,
        last_name: g.lastName,
        birth_date: g.birthDate,
        nationality: g.nationality.toUpperCase(),
        is_minor: g.isMinor,
        // First-time insert on a final=true PATCH is the booker confirming
        // their own data — same row never existed before because extract-doc
        // skips the booker (no row at extract time). Without this attribution
        // the dashboard's deriveGuestState reports the booker as 'pending'
        // forever even though their wizard is done.
        ...(parsed.data.final === true ? { submitted_by: "self" } : {}),
        email: g.isMinor ? null : (g.email || null),
        sex: g.isMinor ? null : (g.sex || null),
        birth_place_country: g.isMinor ? null : (g.birthPlaceCountry?.toUpperCase() || null),
        residence_country: g.isMinor ? null : (g.residenceCountry?.toUpperCase() || null),
        doc_type: g.isMinor ? null : (g.docType || null),
        doc_number: g.isMinor ? null : (g.docNumber || null),
        doc_issuing_country: g.isMinor ? null : (g.docIssuingCountry?.toUpperCase() || null),
        ...(g.extractedFields !== undefined ? { extracted_fields: g.extractedFields } : {}),
        ...(g.documentId !== undefined ? { document_id: g.documentId } : {}),
        // Server-derived biometric verdict (same source as the update path).
        ...faceFields,
      });
    }

    let updatedCount = 0;
    let insertedCount = 0;
    for (const { id, patch } of updates) {
      const { error: updErr } = await admin
        .from("booking_guests")
        .update(patch)
        .eq("id", id)
        .eq("booking_id", bookingId);
      if (updErr) {
        console.error("[stay/manifest PATCH] update failed:", updErr);
        return NextResponse.json({ error: "Save failed" }, { status: 500 });
      }
      updatedCount++;
    }
    if (inserts.length > 0) {
      const { error: insErr } = await admin
        .from("booking_guests")
        .insert(inserts);
      if (insErr) {
        console.error("[stay/manifest PATCH] insert failed:", insErr);
        return NextResponse.json({ error: "Save failed" }, { status: 500 });
      }
      insertedCount = inserts.length;
    }

    // Mark every row written in this PATCH as submitted_by='self' if not
    // already attributed to another path (booker_minor / booker). Without
    // this the dashboard deriveGuestState reports the booker as "pending"
    // forever and the progress counter undercounts (e.g. shows 2 of 3
    // even when all rows are visually verified).
    if (parsed.data.final === true) {
      const ids = updates.map((u) => u.id).filter(Boolean) as string[];
      if (ids.length > 0) {
        await admin
          .from("booking_guests")
          .update({ submitted_by: "self" })
          .in("id", ids)
          .eq("booking_id", bookingId)
          .is("submitted_by", null);
      }
    }

    // Pre-check-in finalization: Step 4 consent sends `final: true` once.
    // First time we see it (precheckin_completed_at is NULL) we stamp the
    // booking and fire a single host push. Subsequent calls (refresh,
    // re-submit) are no-ops at the DB level so the host never gets a
    // duplicate notification.
    if (parsed.data.final === true && !booking.precheckin_completed_at) {
      // TULPS Art. 109 gate: every non-minor adult who has ENGAGED with the
      // upload flow must have a document before we stamp completion.
      //
      // Placeholder rows (nationality='XX', birth_date='1900-01-01') are
      // created by ensureCompanionPlaceholders so the booker can share upload
      // links AFTER confirming their own check-in — these must NOT block the
      // booker. Companions complete /guest-doc/[token] independently; the
      // access-code release (manifest completeness gate) handles the final TULPS
      // check once all documents are in.
      const { count: missingDocs } = await admin
        .from("booking_guests")
        .select("id", { count: "exact", head: true })
        .eq("booking_id", bookingId)
        .eq("is_minor", false)
        .is("document_id", null)
        .not("nationality", "eq", "XX"); // exclude companion placeholders
      if ((missingDocs ?? 0) > 0) {
        return NextResponse.json(
          { error: "All guests must upload their document before finalising check-in" },
          { status: 422 },
        );
      }

      const stampedAt = new Date().toISOString();
      const { data: updatedBooking, error: stampErr } = await admin
        .from("bookings")
        .update({ precheckin_completed_at: stampedAt })
        .eq("id", bookingId)
        .is("precheckin_completed_at", null)
        .select("id")
        .maybeSingle();
      // Update raced with another finalize? Then updatedBooking is null
      // and we skip the push — the winning request already fired.
      if (stampErr) {
        console.error("[stay/manifest PATCH] precheckin stamp failed:", stampErr);
      } else if (updatedBooking) {
        const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
        const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
        const propertyId = (room as { property_id?: string } | null)?.property_id;
        const totalGuests =
          ((booking.adults as number | null) ?? 0) +
          ((booking.children as number | null) ?? 0);
        if (propertyId) {
          notifyHostGuestPreCheckinComplete(propertyId, {
            guestName: (guest as { name?: string | null } | null)?.name ?? null,
            bookingRef: booking.booking_ref as string,
            bookingId,
            totalGuests: totalGuests > 0 ? totalGuests : parsed.data.guests.length,
          });
        }

        // Booker confirmation email — gives a stable re-entry point.
        // Mobile Safari sometimes drops the post-Consent router.push, so
        // this email is the booker's reliable path back to the portal +
        // (for multi-guest) the Gestisci ospiti dashboard.
        const bookerEmail =
          (guest as { email?: string | null } | null)?.email ?? null;
        const bookerName =
          (guest as { name?: string | null } | null)?.name ?? "Guest";
        const bookerLanguage =
          (guest as { language?: string | null } | null)?.language ?? null;
        if (bookerEmail && propertyId) {
          const { data: propertyRow } = await admin
            .from("properties")
            .select("name")
            .eq("id", propertyId)
            .maybeSingle();
          const propertyName =
            (propertyRow?.name as string | undefined) ?? "your stay";
          const fresh = generateGuideToken(bookingId);
          const origin =
            process.env.NEXT_PUBLIC_SITE_URL ?? "https://bedly.io";
          const portalUrl = `${origin}/stay/${bookingId}?token=${encodeURIComponent(fresh)}`;
          const isMultiGuest = totalGuests > 1;
          const manageUrl = isMultiGuest
            ? `${origin}/stay/${bookingId}/guests?token=${encodeURIComponent(fresh)}`
            : null;
          const { count: missingDocsForEmail } = await admin
            .from("booking_guests")
            .select("id", { count: "exact", head: true })
            .eq("booking_id", bookingId)
            .eq("is_minor", false)
            .is("document_id", null)
            .not("nationality", "eq", "XX"); // exclude companion placeholders
          try {
            await sendBookerCheckinConfirmation({
              to: bookerEmail,
              bookerName,
              propertyName,
              bookingRef: booking.booking_ref as string,
              checkInDate: (booking.check_in as string) ?? "",
              portalUrl,
              manageGuestsUrl: manageUrl,
              missingGuestCount: missingDocsForEmail ?? 0,
              language: bookerLanguage,
            });
          } catch (mailErr) {
            console.error("[stay/manifest PATCH] booker confirmation email failed", mailErr);
          }
        }
      }
    }

    return NextResponse.json({ ok: true, updated: updatedCount, inserted: insertedCount });
  } catch (err) {
    console.error("[stay/manifest PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
