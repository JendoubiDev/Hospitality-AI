import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const bookingId = request.nextUrl.searchParams.get("bookingId");
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const supabase = createAdminClient();
  // Multi-property aware: a manager owning multiple properties can land on
  // a booking detail for any of them and try to download the agreement.
  // Scope by every owned property, not the cookie-active one, otherwise
  // the download fails for non-active-property bookings.
  const ownedIds = await getOwnedPropertyIds(auth.user.id);
  if (ownedIds.length === 0) {
    return NextResponse.json({ error: "Agreement not found" }, { status: 404 });
  }

  const { data: agreement } = await supabase
    .from("rental_agreements")
    .select("pdf_url, bookings!inner(rooms!inner(property_id))")
    .eq("booking_id", bookingId)
    .in("bookings.rooms.property_id", ownedIds)
    .single();

  if (!agreement?.pdf_url) {
    return NextResponse.json({ error: "Agreement not found" }, { status: 404 });
  }

  // Generate a signed URL valid for 1 hour
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(agreement.pdf_url, 3600);

  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Failed to generate download URL" }, { status: 500 });
  }

  // Redirect to the signed URL
  return NextResponse.redirect(data.signedUrl);
}
