// ISO 3166-1 alpha-2 country code (uppercase, 2 letters). Validated at
// the schema layer too — DB constraint mirrors this regex.
export type CountryCode = string;

export type AIVerificationStatus =
  | "pending"
  | "verified"
  | "rejected"
  | "manual_review"
  | "manual_uploaded";

export type GuestSex = "M" | "F";

export type GuestDocType =
  | "passport"
  | "identity_card"
  | "drivers_license"
  | "residence_permit";

/**
 * Guest manifest entry — what the booking widget collects per person and
 * what the API persists to `booking_guests`. The booker is included
 * (no special-casing in the manifest itself; the booker's `email`
 * matches the booking's `guests.email`).
 *
 * Fields added by migration 073 (TULPS Art. 109 — identity fields):
 * first_name, last_name, sex, birth_place_country, residence_country,
 * doc_type, doc_number, doc_issuing_country.
 * All are optional at submission time (collected opportunistically —
 * admins can complete them via the guest-upload flow).
 */
export interface BookingGuestInput {
  fullName: string;
  // v2 — split name; fullName is derived as `${firstName} ${lastName}` when
  // both are provided. Kept for backward compat with existing bookings.
  firstName?: string;
  lastName?: string;
  birthDate: string; // YYYY-MM-DD
  birthPlace?: string;
  nationality: CountryCode;
  /** Required for adults, omitted for minors (parent owns the link). */
  email?: string;
  /** Local id (UUID) of the parent guest entry, to link minors to their adult. */
  parentGuestId?: string;

  // --- Migration 073 compliance fields (optional, collected in widget v2) ---
  sex?: GuestSex;
  /** ISO alpha-2 country of birth (e.g. "IT"). */
  birthPlaceCountry?: CountryCode;
  /** ISO alpha-2 country of residence (e.g. "DE"). */
  residenceCountry?: CountryCode;
  docType?: GuestDocType;
  docNumber?: string;
  /** ISO alpha-2 country that issued the document. */
  docIssuingCountry?: CountryCode;
}

/**
 * What the API returns to the manager dashboard / guest-doc page.
 * Tokens are deliberately omitted from any host-facing response — they
 * live only in the email body.
 */
export interface BookingGuestDTO {
  id: string;
  bookingId: string;
  fullName: string;
  birthDate: string;
  birthPlace: string | null;
  nationality: CountryCode;
  isMinor: boolean;
  parentGuestId: string | null;
  email: string | null;
  documentId: string | null;
  aiVerificationStatus: AIVerificationStatus;
  consentGivenAt: string | null;
  reminderT3SentAt: string | null;
  reminderT1SentAt: string | null;
  reminderD0SentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Compute is_minor for a guest based on the stay's check-in date —
 * a guest who turns 18 between booking and check-in counts as adult
 * for compliance purposes. (Italian comuni accept "age at check-in" or
 * "age at booking" interchangeably; we standardize on check-in date so
 * the manifest stays consistent with what the host registers.)
 *
 * Returns true when the guest will be < 18 on the check-in date.
 */
export function computeIsMinor(birthDate: string, checkInDate: string): boolean {
  const dob = new Date(birthDate);
  const checkIn = new Date(checkInDate);
  if (isNaN(dob.getTime()) || isNaN(checkIn.getTime())) return false;
  let age = checkIn.getFullYear() - dob.getFullYear();
  const m = checkIn.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && checkIn.getDate() < dob.getDate())) age--;
  return age < 18;
}

const VALID_DOC_TYPES: GuestDocType[] = [
  "passport",
  "identity_card",
  "drivers_license",
  "residence_permit",
];

/**
 * Validation rules for a single guest input. Returns the first error
 * found (string) or null when the guest is valid. Mirrored on the
 * server in the API route so a tampered client can't bypass.
 */
export function validateGuestInput(g: BookingGuestInput): string | null {
  if (!g.fullName || g.fullName.trim().length < 2)
    return "Full name is required";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(g.birthDate))
    return "Birth date must be in YYYY-MM-DD format";
  if (!g.nationality || !/^[A-Z]{2}$/.test(g.nationality))
    return "Nationality must be a 2-letter ISO country code (e.g. IT)";
  if (g.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g.email))
    return "Email format is invalid";
  // Migration 073 — optional but cross-field: doc_number required when
  // doc_type is set (either both present or neither).
  if (g.docType && !VALID_DOC_TYPES.includes(g.docType))
    return "Document type is invalid";
  if (g.docType && (!g.docNumber || g.docNumber.trim().length === 0))
    return "Document number is required when document type is provided";
  if (g.sex && g.sex !== "M" && g.sex !== "F")
    return "Sex must be M or F";
  return null;
}
