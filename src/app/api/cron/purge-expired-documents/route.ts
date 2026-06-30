import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";
import * as Sentry from "@sentry/nextjs";

/**
 * C-5: GDPR Art. 5(1)(e) / Privacy Policy compliance.
 * Purge biometric and identity document data for stays that checked out
 * more than 6 months ago. The Privacy Policy states:
 *   "Identity documents: Auto-deleted 6 months after check-out (as
 *    required by Italian law)."
 *
 * What is purged:
 *   - Storage objects: front_photo, back_photo, selfie_photo URLs
 *   - guest_documents rows (file metadata + Didit session references)
 *   - booking_guests: extracted_fields, face_match_score, liveness_score,
 *     liveness_verdict, document_id, face_verified, face_verified_by,
 *     face_verified_at (biometric processing artefacts)
 *
 * What is RETAINED (TULPS Art. 109 / Italian tax law / GDPR Art. 17(3)(b)):
 *   - booking_guests: full_name, birth_date, nationality, doc_type,
 *     doc_number, is_minor (anagraphic record required for police reporting)
 *   - bookings row and financial records (10-year Italian tax retention)
 *   - audit_logs entries
 *
 * Schedule: 1st of each month at 2:00 AM UTC (vercel.json).
 */

const SIX_MONTHS_MS = 6 * 30 * 24 * 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - SIX_MONTHS_MS).toISOString();

  let purgedDocs = 0;
  let purgedFiles = 0;
  let errors = 0;

  try {
    // 1. Find bookings that checked out more than 6 months ago and still have
    //    guest_documents rows (i.e. documents haven't been purged yet).
    const { data: expiredBookings, error: bookingsErr } = await admin
      .from("bookings")
      .select("id")
      .lt("check_out", cutoff)
      // B-1 (audit): canonical statuses are HYPHENATED ("checked-out"/"checked-in").
      // The previous underscore literals matched ZERO completed stays, so the
      // 6-month biometric/ID purge silently never ran (GDPR Art. 5(1)(e)/Art. 9).
      .in("status", ["checked-out", "confirmed", "checked-in"]);

    if (bookingsErr) {
      Sentry.captureException(bookingsErr, { extra: { context: "purge-expired-documents:query" } });
      return NextResponse.json({ error: "Failed to query expired bookings" }, { status: 500 });
    }

    if (!expiredBookings || expiredBookings.length === 0) {
      return NextResponse.json({ ok: true, purgedDocs: 0, purgedFiles: 0, message: "No expired documents" });
    }

    const bookingIds = expiredBookings.map((b: { id: string }) => b.id);

    // 2. Fetch guest_documents for these bookings to get Storage file paths.
    const { data: guestDocs, error: docsErr } = await admin
      .from("guest_documents")
      .select("id, booking_id, front_photo, back_photo, selfie_photo")
      .in("booking_id", bookingIds);

    if (docsErr) {
      Sentry.captureException(docsErr, { extra: { context: "purge-expired-documents:fetch-docs" } });
      return NextResponse.json({ error: "Failed to fetch guest documents" }, { status: 500 });
    }

    // 3. Delete Storage objects for each document row.
    for (const doc of guestDocs ?? []) {
      const paths: string[] = [];
      for (const field of ["front_photo", "back_photo", "selfie_photo"] as const) {
        const url = doc[field] as string | null;
        if (!url) continue;
        // Extract storage path from the Supabase public URL.
        // URL format: https://<project>.supabase.co/storage/v1/object/public/<bucket>/<path>
        const match = url.match(/\/storage\/v1\/object\/(?:public|sign)\/[^/]+\/(.+)/);
        if (match?.[1]) paths.push(decodeURIComponent(match[1]));
      }

      if (paths.length > 0) {
        const { error: storageErr } = await admin.storage
          .from("documents")
          .remove(paths);
        if (storageErr) {
          Sentry.captureException(storageErr, {
            extra: { context: "purge-expired-documents:storage", docId: doc.id },
          });
          errors++;
        } else {
          purgedFiles += paths.length;
        }
      }
    }

    // 4. Delete guest_documents rows (metadata + Didit session refs).
    if ((guestDocs ?? []).length > 0) {
      const docIds = (guestDocs ?? []).map((d: { id: string }) => d.id);
      const { error: deleteDocsErr } = await admin
        .from("guest_documents")
        .delete()
        .in("id", docIds);
      if (deleteDocsErr) {
        Sentry.captureException(deleteDocsErr, { extra: { context: "purge-expired-documents:delete-docs" } });
        errors++;
      } else {
        purgedDocs = docIds.length;
      }
    }

    // 5. Null out biometric processing artefacts on booking_guests rows.
    //    Retain anagraphic fields (full_name, birth_date, nationality, etc.)
    //    as required by TULPS Art. 109.
    const { error: guestPatchErr } = await admin
      .from("booking_guests")
      .update({
        extracted_fields: null,
        face_match_score: null,
        liveness_score: null,
        liveness_verdict: null,
        document_id: null,
        face_verified: false,
        face_verified_by: null,
        face_verified_at: null,
      })
      .in("booking_id", bookingIds);

    if (guestPatchErr) {
      Sentry.captureException(guestPatchErr, { extra: { context: "purge-expired-documents:null-biometrics" } });
      errors++;
    }

    // 6. Log the purge in audit_logs for GDPR accountability.
    await admin.from("audit_logs").insert({
      action: "cron.purge_expired_documents",
      metadata: {
        cutoff_date: cutoff,
        expired_booking_count: bookingIds.length,
        purged_doc_rows: purgedDocs,
        purged_storage_files: purgedFiles,
        errors,
      },
    });

    return NextResponse.json({
      ok: true,
      purgedDocs,
      purgedFiles,
      expiredBookings: bookingIds.length,
      errors,
    });
  } catch (err) {
    Sentry.captureException(err, { extra: { context: "purge-expired-documents:unhandled" } });
    console.error("[cron/purge-expired-documents]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
