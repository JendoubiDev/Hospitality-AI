import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const bookingId = request.nextUrl.searchParams.get("bookingId");
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const supabase = createAdminClient();

  const { data: agreement } = await supabase
    .from("rental_agreements")
    .select("pdf_url")
    .eq("booking_id", bookingId)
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
