"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { sendVerificationLink } from "@/lib/email/verification-link";
import { verifyDocument } from "@/lib/ai/verify-document";
import { getProperty } from "@/lib/supabase/get-property-id";
import { randomBytes } from "crypto";

export async function createVerificationRequest(bookingId: string) {
  const supabase = createAdminClient();
  const property = await getProperty();

  // Get booking + guest details (incl. language for email + verify-page locale)
  const { data: booking } = await supabase
    .from("bookings")
    .select("*, guests(id, name, email, language), rooms(name)")
    .eq("id", bookingId)
    .single();

  if (!booking || !booking.guests) {
    return { error: "Booking not found" };
  }

  // Check if verification already exists. A booking can have legacy duplicate
  // guest_documents rows, so always use the newest one the manager sees.
  const { data: existing } = await supabase
    .from("guest_documents")
    .select("id, token, verified_at, expires_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing?.verified_at) {
    return { error: "Already verified", alreadyVerified: true };
  }

  if (existing) {
    let token = existing.token;
    let resent = true;
    const expired = existing.expires_at && new Date(existing.expires_at) < new Date();

    if (expired) {
      token = randomBytes(32).toString("hex");
      const { error: updateError } = await supabase
        .from("guest_documents")
        .update({
          token,
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        })
        .eq("id", existing.id);
      if (updateError) return { error: updateError.message };
      resent = false;
    }

    // Resend a still-valid link, or send a freshly rotated link if the old
    // token had expired. Never email an expired identity-verification token.
    await sendVerificationLink({
      guestName: booking.guests.name,
      guestEmail: booking.guests.email,
      token,
      propertyName: property.name,
      roomName: booking.rooms?.name || "Room",
      checkIn: booking.check_in,
      locale: booking.guests.language || undefined,
    });
    return { success: true, resent };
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
    propertyName: property.name,
    roomName: booking.rooms?.name || "Room",
    checkIn: booking.check_in,
    locale: booking.guests.language || undefined,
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

  if (!doc) {
    if (findError?.code === "PGRST116") {
      // Row not found — check if it ever existed but has expired
      const { data: expired } = await supabase
        .from("guest_documents")
        .select("expires_at")
        .eq("token", token)
        .maybeSingle();
      if (expired) return { error: "Link expired" };
    }
    return { error: "Invalid or expired link" };
  }
  if (doc.verified_at) return { error: "Already verified" };
  if (new Date(doc.expires_at) < new Date()) return { error: "Link expired" };

  // Get guest name for AI verification
  const { data: docWithGuest } = await supabase
    .from("guest_documents")
    .select("guest_id, guests(name)")
    .eq("id", doc.id)
    .single();

  const guestName = (docWithGuest as unknown as { guests?: { name: string } })?.guests?.name || "";

  // Run AI document verification
  let aiResult = null;
  try {
    aiResult = await verifyDocument(data.frontPhoto, data.backPhoto, guestName);
  } catch {
    // AI verification failed — continue with manual data
  }

  // Use AI-extracted data if available, fallback to user input
  const finalDocNumber = aiResult?.extractedData.documentNumber || data.docNumber;
  const finalNationality = aiResult?.extractedData.nationality || data.nationality;
  const finalDocType = aiResult?.extractedData.documentType || data.docType;

  // Only auto-verify if AI says valid with high confidence
  const autoVerified = aiResult?.valid && aiResult.confidence === "high";

  const { error } = await supabase
    .from("guest_documents")
    .update({
      doc_type: finalDocType,
      doc_number: finalDocNumber,
      nationality: finalNationality,
      front_photo: data.frontPhoto,
      back_photo: data.backPhoto,
      signature: data.signature,
      house_rules_accepted: data.houseRulesAccepted,
      verified_at: autoVerified ? new Date().toISOString() : null,
      ai_result: aiResult ?? null,
    })
    .eq("id", doc.id);

  if (error) return { error: error.message };

  return {
    success: true,
    aiVerification: aiResult
      ? {
          valid: aiResult.valid,
          confidence: aiResult.confidence,
          extractedName: aiResult.extractedData.fullName,
          extractedNumber: aiResult.extractedData.documentNumber,
          extractedNationality: aiResult.extractedData.nationality,
          nameMatch: aiResult.checks.nameMatch,
          documentNotExpired: aiResult.checks.documentNotExpired,
          imageQuality: aiResult.checks.imageQuality,
          issues: aiResult.issues,
          requiresManualReview: aiResult.requiresManualReview,
          autoVerified,
        }
      : null,
  };
}

export async function approveVerification(bookingId: string) {
  const supabase = createAdminClient();
  // Approve the most recent guest_documents row for this booking — same
  // ordering rule as getVerificationStatus so the host always acts on what
  // they're seeing in the dialog. Only flips when no verified_at is set.
  const { data: doc } = await supabase
    .from("guest_documents")
    .select("id, verified_at, front_photo")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!doc) return { error: "No document submitted" };
  if (doc.verified_at) return { error: "Already verified", alreadyVerified: true };
  if (!doc.front_photo) return { error: "No document submitted" };

  const { error } = await supabase
    .from("guest_documents")
    .update({ verified_at: new Date().toISOString() })
    .eq("id", doc.id);

  if (error) return { error: error.message };
  return { success: true };
}

export async function getVerificationStatus(bookingId: string) {
  const supabase = createAdminClient();
  // A booking can accumulate more than one guest_documents row (legacy
  // pre-fill at booking creation + a fresh one when the manager re-sends
  // the verification link). Take the MOST RECENT row so the manager sees
  // the latest submission, and use maybeSingle so a missing row doesn't
  // throw. Architectural cleanup is tracked in #116.
  const { data } = await supabase
    .from("guest_documents")
    .select("id, doc_type, doc_number, nationality, verified_at, house_rules_accepted, front_photo, back_photo, ai_result, created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data;
}
