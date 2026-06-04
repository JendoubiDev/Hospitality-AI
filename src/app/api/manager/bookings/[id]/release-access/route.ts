import { NextRequest, NextResponse } from "next/server";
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
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth({ requireMfa: true });
  if (auth.error) return auth.error;

  const { id: bookingId } = await params;

  const parsed = bodySchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "reason is required" }, { status: 400 });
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

  // 1. Attempt release FIRST — compliance row must only exist when code was actually sent
  const result = await releaseAccessCodeIfReady(bookingId, admin, {
    bypassCompliance: true,
  });

  // 2. Audit trail — always written (records the override attempt, outcome, and host's reason)
  const { error: auditError } = await admin.from("audit_logs").insert({
    action: "compliance.manual_override",
    resource_type: "booking",
    resource_id: bookingId,
    user_id: auth.user.id,
    metadata: { override_reason: reason, property_id: propertyId, released: result.released, release_reason: result.reason },
  });
  if (auditError) console.error("[release-access] audit_logs insert failed", auditError);

  // 3. Compliance row — only when the code was actually released
  if (result.released) {
    const { error: csError } = await admin.from("compliance_submissions").insert({
      booking_id: bookingId,
      property_id: propertyId,
      authority: "manual_override",
      success: true,
      submission_ref: `manual:${auth.user.id}`,
    });
    if (csError) console.error("[release-access] compliance_submissions insert failed", csError);
  }

  return NextResponse.json({
    released: result.released,
    reason: result.reason,
    warning: result.released ? undefined : result.reason,
  });
}
