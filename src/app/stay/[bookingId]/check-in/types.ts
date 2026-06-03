/**
 * Shared types for the check-in v2 wizard.
 * BE contract: src/app/api/stay/[bookingId]/extract-doc/route.ts
 *              src/app/api/stay/[bookingId]/manifest/route.ts
 */

// "selfie" sits between "upload" and "verify" to satisfy the IT de visu
// requirement (ministerial circular 2024-11-18): the host must see the
// guest's face next to the document before access is granted. Issue #248.
// "save" (Step 5) persists doc photos + selfie video to Supabase Storage.
export type StepId = "upload" | "selfie" | "verify" | "share" | "others" | "consent" | "save" | "success";

// "others" is kept as a valid StepId for URL backward-compat but removed from
// the active STEP_ORDER — multi-guest bookings now use "share" instead.
export const STEP_ORDER: StepId[] = [
  "upload",
  "selfie",
  "verify",
  // "share" removed — now a destination at /stay/[id]/guests (multi-guest only)
  "consent",
  "save",
  "success",
];

export interface ExtractedFields {
  firstName: string | null;
  lastName: string | null;
  sex: "M" | "F" | null;
  birthDate: string | null;
  birthPlaceCountry: string | null;
  nationality: string | null;
  docType: "passport" | "identity_card" | "drivers_license" | "residence_permit" | null;
  docNumber: string | null;
  docIssuingCountry: string | null;
}

export interface FaceMatchOutcome {
  score: number;
  verdict: "pass" | "fail" | "review";
  notes: string | null;
}

export interface LivenessOutcome {
  score: number; // 0.0–1.0 (normalised from Didit 0-100)
  verdict: "pass" | "fail" | "review";
}

/** Bundled verification result threaded through wizard state so manifest
 *  PATCH can persist it after the booking_guests row is created. */
export interface VerificationData {
  faceMatch: FaceMatchOutcome | null;
  liveness: LivenessOutcome | null;
}

export interface ExtractDocResponse {
  extracted: ExtractedFields;
  confidence: "high" | "medium" | "low";
  documentId: string | null;
  /** Present only when a selfie was uploaded with the doc (de visu). */
  faceMatch: FaceMatchOutcome | null;
  /** Present only when a selfie was uploaded. */
  liveness: LivenessOutcome | null;
}

/** Handoff payload from Step1Upload → Step1bSelfie.
 *  The wizard holds these in-memory between steps; extract-doc is only
 *  called once we have all three images (front + back? + selfie). */
export interface DocFiles {
  docType: ExtractedFields["docType"] | "";
  front: File;
  back: File | null;
}

/** Form state for a single guest as held by the wizard. */
export interface WizardGuest {
  id?: string;
  isMinor: boolean;
  firstName: string;
  lastName: string;
  sex: "M" | "F" | "";
  birthDate: string;
  nationality: string;
  birthPlaceCountry: string;
  residenceCountry: string;
  docType: ExtractedFields["docType"] | "";
  docNumber: string;
  docIssuingCountry: string;
  email: string;
  // Wizard-only: track the source so we can pass extractedFields + documentId
  // to the manifest PATCH for audit. NULL when guest used manual entry.
  documentId: string | null;
  extractedSnapshot: ExtractedFields | null;
  // Face/liveness scores from extract-doc. Threaded through wizard state so
  // manifest PATCH can persist them after creating the booking_guests row.
  // The server recomputes face_verified from these scores — never trusts a boolean.
  verification: VerificationData | null;
}

export function emptyGuest(): WizardGuest {
  return {
    isMinor: false,
    firstName: "",
    lastName: "",
    sex: "",
    birthDate: "",
    nationality: "",
    birthPlaceCountry: "",
    residenceCountry: "",
    docType: "",
    docNumber: "",
    docIssuingCountry: "",
    email: "",
    documentId: null,
    extractedSnapshot: null,
    verification: null,
  };
}

/** Map an extract-doc response onto an empty WizardGuest, preserving nulls
 *  as empty strings (form-friendly) and the extracted snapshot for audit. */
export function guestFromExtraction(
  ex: ExtractDocResponse,
): WizardGuest {
  const g = emptyGuest();
  g.firstName = ex.extracted.firstName ?? "";
  g.lastName = ex.extracted.lastName ?? "";
  g.sex = ex.extracted.sex ?? "";
  g.birthDate = ex.extracted.birthDate ?? "";
  g.nationality = ex.extracted.nationality ?? "";
  g.birthPlaceCountry = ex.extracted.birthPlaceCountry ?? "";
  // Residence isn't extractable from most docs — leave for user to fill.
  g.residenceCountry = "";
  g.docType = ex.extracted.docType ?? "";
  g.docNumber = ex.extracted.docNumber ?? "";
  g.docIssuingCountry = ex.extracted.docIssuingCountry ?? "";
  g.documentId = ex.documentId;
  g.extractedSnapshot = ex.extracted;
  if (ex.faceMatch !== null || ex.liveness !== null) {
    g.verification = { faceMatch: ex.faceMatch ?? null, liveness: ex.liveness ?? null };
  }
  return g;
}

/** Adult validation: every TULPS-required field must be set. Minors get a
 *  lighter check (anagraphic only). Mirrors the server-side gate in
 *  api/cron/access-info-send and api/stay/[bookingId]/manifest. */
export function isGuestComplete(g: WizardGuest): boolean {
  if (!g.firstName || !g.lastName || !g.birthDate || !g.nationality) return false;
  if (g.isMinor) return true;
  if (!g.sex || !g.birthPlaceCountry || !g.residenceCountry) return false;
  if (!g.docType || !g.docNumber || !g.docIssuingCountry) return false;
  return true;
}
