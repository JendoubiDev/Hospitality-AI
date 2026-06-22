import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"]);

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`receipt:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const form = await request.formData();
  const ref = form.get("ref") as string | null;
  const file = form.get("file") as File | null;
  const email = form.get("email") as string | null;

  if (!ref || !file) return NextResponse.json({ error: "Missing ref or file" }, { status: 400 });
  if (!email) return NextResponse.json({ error: "Email required for verification" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "File too large (max 5MB)" }, { status: 400 });
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });

  const supabase = createAdminClient();

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, guest_id, pending_payment_method, rooms(property_id)")
    .eq("booking_ref", ref)
    .single();

  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  // Verify the email matches the guest on this booking
  const { data: guest } = await supabase
    .from("guests")
    .select("email")
    .eq("id", booking.guest_id)
    .single();
  if (!guest || guest.email?.toLowerCase() !== email.toLowerCase()) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  if (booking.pending_payment_method !== "bank_transfer") {
    return NextResponse.json({ error: "This booking is not awaiting a bank transfer" }, { status: 400 });
  }

  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propertyId = room?.property_id || "unknown";
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().slice(0, 5);
  const path = `receipts/${propertyId}/${booking.id}-${Date.now()}.${ext}`;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: uploadErr } = await supabase.storage
    .from("documents")
    .upload(path, bytes, { contentType: file.type, upsert: true });

  if (uploadErr) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const { error: updateErr } = await supabase
    .from("bookings")
    .update({ payment_receipt_url: path })
    .eq("id", booking.id);

  if (updateErr) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json({ success: true, path });
}
