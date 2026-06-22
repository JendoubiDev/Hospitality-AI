import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { auditLog } from "@/lib/audit-log";

const bodySchema = z.object({
  guestId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth({ requireOwner: true, requireMfa: true });
  if (auth.error) return auth.error;

  let guestId: string;
  try {
    const raw = await request.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    guestId = parsed.data.guestId;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: ownerCheck } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id, properties!inner(owner_user_id))")
    .eq("guest_id", guestId)
    .limit(1)
    .maybeSingle();

  type BookingOwnerCheck = {
    id: string;
    rooms: { property_id: string; properties: { owner_user_id: string | null } } | null;
  };
  const booking = ownerCheck as BookingOwnerCheck | null;
  const ownerUserId = booking?.rooms?.properties?.owner_user_id;

  if (!booking || ownerUserId !== auth.user.id) {
    return NextResponse.json({ error: "Guest not found or access denied" }, { status: 403 });
  }

  try {
    const { error: guestErr } = await admin
      .from("guests")
      .update({ name: "Deleted User", email: null, phone: null, notes: null })
      .eq("id", guestId);
    if (guestErr) throw guestErr;

    // Null biometric columns. Retain full_name/birth_date/nationality/document_type for TULPS Art.109.
    const { error: bgErr } = await admin
      .from("booking_guests")
      .update({
        document_id: null,
        face_verified: false,
        face_verified_by: null,
        face_verified_at: null,
        face_match_score: null,
        liveness_score: null,
        liveness_verdict: null,
        extracted_fields: null,
      })
      .eq("guest_id", guestId);
    if (bgErr) throw bgErr;

    // guest_documents stores the file URLs in front_photo/back_photo/selfie_photo
    // (migrations 002 + 081) — NOT file_url/selfie_url. Selecting non-existent
    // columns returns an error with data=null; surfacing it (instead of swallowing)
    // ensures we never silently skip deleting the actual biometric files.
    const { data: docs, error: docsFetchErr } = await admin
      .from("guest_documents")
      .select("id, front_photo, back_photo, selfie_photo")
      .eq("guest_id", guestId);
    if (docsFetchErr) throw docsFetchErr;

    for (const doc of docs ?? []) {
      const paths: string[] = [];
      for (const url of [doc.front_photo, doc.back_photo, doc.selfie_photo]) {
        if (!url) continue;
        // Match the same URL shapes as the purge-expired-documents cron, incl. signed URLs.
        const match = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/[^/]+\/(.+)/.exec(url as string);
        if (match?.[1]) paths.push(decodeURIComponent(match[1].split("?")[0]));
      }
      if (paths.length > 0) {
        const { error: removeErr } = await admin.storage.from("documents").remove(paths);
        if (removeErr) throw removeErr;
      }
    }

    const { error: docsErr } = await admin
      .from("guest_documents")
      .delete()
      .eq("guest_id", guestId);
    if (docsErr) throw docsErr;

    auditLog({
      action: "guest.erase",
      userId: auth.user.id,
      resourceId: guestId,
      resourceType: "guest",
      metadata: { erased_by: auth.user.email, docs_deleted: docs?.length ?? 0 },
      ip: request.headers.get("x-forwarded-for")?.split(",")[0] ?? undefined,
    });

    return NextResponse.json({ erased: true, docs_deleted: docs?.length ?? 0 });
  } catch (err) {
    console.error("[gdpr-erase]", err);
    Sentry.captureException(err, { extra: { context: "admin/gdpr-erase", guestId } });
    return NextResponse.json({ error: "Erasure failed" }, { status: 500 });
  }
}
