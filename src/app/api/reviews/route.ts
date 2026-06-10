import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifySlack } from "@/lib/slack";
import { resend } from "@/lib/email/resend";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { safeFromName } from "@/lib/email/sanitize-from";
import { z } from "zod";
import { dbErrorResponse } from "@/lib/api-error";
import { logNotificationDelivery } from "@/lib/notifications/delivery-logger";
import { notifyHostNewReview } from "@/lib/push/notify-host";

const submitSchema = z.object({
  bookingId: z.string().uuid(),
  token: z.string().min(1).max(500),
  rating: z.number().min(1).max(5),
  comment: z.string().max(2000).optional(),
});

// POST — guest submits a review (requires signed guide token)
export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { bookingId, token, rating, comment } = parsed.data;
  if (!validateGuideToken(bookingId, token)) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`review:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const supabase = createAdminClient();

  // Get booking + guest info
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, booking_ref, guest_id, rooms(property_id)")
    .eq("id", bookingId)
    .single();

  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Check for existing review
  const { data: existing } = await supabase
    .from("reviews")
    .select("id")
    .eq("booking_id", bookingId)
    .single();

  if (existing) {
    return NextResponse.json({ error: "Review already submitted" }, { status: 409 });
  }

  // booking.rooms is the embedded room; pull its property_id for the direct link.
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propertyId = (room as { property_id?: string } | null)?.property_id ?? null;

  // Insert review
  const { data: review, error } = await supabase
    .from("reviews")
    .insert({
      booking_id: bookingId,
      property_id: propertyId, // #310: direct link (backfill covers old rows)
      guest_id: booking.guest_id,
      rating,
      comment: comment || null,
      source: "bedly",
    })
    .select()
    .single();

  if (error) return dbErrorResponse(error, "reviews");

  // Get guest name for notification
  const { data: guest } = await supabase
    .from("guests")
    .select("name")
    .eq("id", booking.guest_id)
    .single();

  const stars = "\u2b50".repeat(rating);
  notifySlack(
    `New review: ${stars} from ${guest?.name || "Guest"} (${booking.booking_ref})${comment ? `: "${comment.slice(0, 100)}"` : ""}`,
    "booking"
  );

  // Web Push to host (respects new_review preference)
  const pushPropertyId = ((booking as Record<string, unknown>).rooms as { property_id?: string } | null)?.property_id;
  if (pushPropertyId) {
    notifyHostNewReview(pushPropertyId, {
      guestName: guest?.name ?? null,
      rating,
      comment: comment ?? null,
    });
  }

  // Email notification to manager
  let reviewPropertyId: string | null = null;
  try {
    const roomData = (booking as Record<string, unknown>).rooms as { property_id?: string } | null;
    reviewPropertyId = roomData?.property_id ?? null;
    if (roomData?.property_id) {
      const { data: prop } = await supabase
        .from("properties")
        .select("name, settings")
        .eq("id", roomData.property_id)
        .single();

      const settings = (prop?.settings || {}) as Record<string, unknown>;
      const ownerUserId = settings.owner_user_id as string | undefined;

      if (ownerUserId) {
        const { data: { users } } = await supabase.auth.admin.listUsers();
        const owner = users?.find((u) => u.id === ownerUserId);

        if (owner?.email && resend) {
          const emailStarted = Date.now();
          const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
          const starsHtml = "&#11088;".repeat(rating) + "&#9734;".repeat(5 - rating);

          await resend.emails.send({
            from: `${safeFromName(prop?.name || "Bedly")} <reviews@bedly.io>`,
            to: owner.email,
            subject: `New ${rating}-star review from ${guest?.name || "a guest"}`,
            html: `
              <div style="font-family:-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:40px 20px">
                <h1 style="font-size:20px;color:#1a1a1a;margin:0">New Guest Review</h1>
                <div style="margin:20px 0;font-size:24px">${starsHtml}</div>
                <p style="font-size:14px;color:#1a1a1a;font-weight:600">${guest?.name || "Guest"}</p>
                ${comment ? `<p style="font-size:14px;color:#666;line-height:1.6;font-style:italic">"${comment}"</p>` : ""}
                <p style="font-size:12px;color:#999;margin-top:16px">Booking #${booking.booking_ref}</p>
                ${rating <= 3 ? '<p style="font-size:13px;color:#d97706;font-weight:600;margin-top:12px">&#9888; This review needs your attention.</p>' : ""}
                <a href="${baseUrl}/manager/reviews" style="display:inline-block;background:#FF385C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:20px">
                  View in dashboard
                </a>
              </div>
            `,
          });
          await logNotificationDelivery({
            propertyId: roomData.property_id,
            userId: ownerUserId,
            channel: "email",
            category: "new_review",
            recipient: owner.email,
            status: "sent",
            provider: "resend",
            latencyMs: Date.now() - emailStarted,
          });
        } else {
          await logNotificationDelivery({
            propertyId: roomData.property_id,
            userId: ownerUserId,
            channel: "email",
            category: "new_review",
            recipient: owner?.email,
            status: "skipped",
            provider: "resend",
            errorMessage: resend ? "Owner email not found" : "Resend not configured",
          });
        }
      }
    }
  } catch (emailErr) {
    console.error("[reviews] Manager email notification failed:", emailErr);
    await logNotificationDelivery({
      propertyId: reviewPropertyId,
      channel: "email",
      category: "new_review",
      status: "failed",
      provider: "resend",
      errorMessage: emailErr instanceof Error ? emailErr.message : "Unknown email delivery error",
    });
  }

  return NextResponse.json({
    success: true,
    reviewId: review.id,
    rating,
    shouldPromptGoogle: rating >= 4,
  });
}

// GET — fetch review for a booking (requires signed guide token)
export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  const token = request.nextUrl.searchParams.get("token");
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`review-get:${ip}`, 20, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("reviews")
    .select("*")
    .eq("booking_id", bookingId)
    .single();

  if (!data) {
    return NextResponse.json({ error: "No review" }, { status: 404 });
  }

  return NextResponse.json(data);
}
