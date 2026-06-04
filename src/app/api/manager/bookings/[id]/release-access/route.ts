import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { releaseAccessCodeIfReady } from "@/lib/checkin/release-access";

const bodySchema = z.object({ reason: z.string().trim().min(3).max(500) });

/**
 * POST /api/manager/bookings/[id]/release-access
 *
 * Manual compliance override: the host confirms they have registered guests
 * with the authority offline and releases the access code by hand.
 *
 * Writes a `manual_override` success row to compliance_submissions — this
 * satisfies the gate and stops the hourly cron from retrying.
 * Also writes an audit_logs entry for accountability.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: bookingId } = await params;

  const parsed = bodySchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Motivo obbligatorio" }, { status: 400 });
  }
  const { reason } = parsed.data;

  const admin = createAdminClient();

  // Fetch the booking to get property_id (compliance_submissions.property_id is NOT NULL)
  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id, properties!inner(id))")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const roomRaw = (booking as { rooms: unknown }).rooms;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as {
    property_id: string;
  } | null;
  const propertyId = room?.property_id;

  if (!propertyId) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(propertyId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Insert the manual_override success row — stops hourly cron retries
  await admin.from("compliance_submissions").insert({
    booking_id: bookingId,
    property_id: propertyId,
    authority: "manual_override",
    success: true,
    submission_ref: `manual:${auth.user.id}`,
  });

  // Audit trail using the same columns as send-receipt route:
  // action, resource_type, resource_id, user_id, metadata
  await admin.from("audit_logs").insert({
    action: "compliance.manual_override",
    resource_type: "booking",
    resource_id: bookingId,
    user_id: auth.user.id,
    metadata: { reason, property_id: propertyId },
  });

  const result = await releaseAccessCodeIfReady(bookingId, admin, {
    bypassCompliance: true,
  });

  return NextResponse.json({ released: result.released, reason: result.reason });
}
