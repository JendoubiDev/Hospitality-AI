"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { sendVerificationLink } from "@/lib/email/verification-link";
import { randomBytes } from "crypto";

export async function createVerificationRequest(bookingId: string) {
  const supabase = createAdminClient();

  // Get booking + guest details
  const { data: booking } = await supabase
    .from("bookings")
    .select("*, guests(id, name, email), rooms(name)")
    .eq("id", bookingId)
    .single();

  if (!booking || !booking.guests) {
    return { error: "Booking not found" };
  }

  // Check if verification already exists
  const { data: existing } = await supabase
    .from("guest_documents")
    .select("id, token, verified_at")
    .eq("booking_id", bookingId)
    .single();

  if (existing?.verified_at) {
    return { error: "Already verified", alreadyVerified: true };
  }

  if (existing) {
    // Resend link with existing token
    await sendVerificationLink({
      guestName: booking.guests.name,
      guestEmail: booking.guests.email,
      token: existing.token,
      propertyName: "Casa Galati",
      roomName: booking.rooms?.name || "Room",
      checkIn: booking.check_in,
    });
    return { success: true, resent: true };
  }

  // Create new verification request
  const token = randomBytes(32).toString("hex");

  const { error } = await supabase.from("guest_documents").insert({
    booking_id: bookingId,
    guest_id: booking.guests.id,
    doc_type: "passport",
    doc_number: "",
    nationality: "",
    token,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });

  if (error) return { error: error.message };

  // Send email with verification link
  await sendVerificationLink({
    guestName: booking.guests.name,
    guestEmail: booking.guests.email,
    token,
    propertyName: "Casa Galati",
    roomName: booking.rooms?.name || "Room",
    checkIn: booking.check_in,
  });

  return { success: true };
}

export async function submitVerification(token: string, data: {
  docType: string;
  docNumber: string;
  nationality: string;
  frontPhoto: string;
  backPhoto: string;
  signature: string;
  houseRulesAccepted: boolean;
}) {
  const supabase = createAdminClient();

  const { data: doc, error: findError } = await supabase
    .from("guest_documents")
    .select("id, expires_at, verified_at")
    .eq("token", token)
    .single();

  if (findError || !doc) return { error: "Invalid or expired link" };
  if (doc.verified_at) return { error: "Already verified" };
  if (new Date(doc.expires_at) < new Date()) return { error: "Link expired" };

  const { error } = await supabase
    .from("guest_documents")
    .update({
      doc_type: data.docType,
      doc_number: data.docNumber,
      nationality: data.nationality,
      front_photo: data.frontPhoto,
      back_photo: data.backPhoto,
      signature: data.signature,
      house_rules_accepted: data.houseRulesAccepted,
      verified_at: new Date().toISOString(),
    })
    .eq("id", doc.id);

  if (error) return { error: error.message };
  return { success: true };
}

export async function getVerificationStatus(bookingId: string) {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("guest_documents")
    .select("id, doc_type, doc_number, nationality, verified_at, house_rules_accepted")
    .eq("booking_id", bookingId)
    .single();

  return data;
}
