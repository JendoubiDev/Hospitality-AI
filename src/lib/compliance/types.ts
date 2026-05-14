/**
 * Compliance export types — shared across Alloggiati (IT), SIBA (PT),
 * and the generic register CSV (CH / Cape Verde).
 *
 * All country fields are ISO 3166-1 alpha-2.
 */

export interface ComplianceGuest {
  firstName: string;
  lastName: string;
  sex: "M" | "F";
  birthDate: string; // YYYY-MM-DD
  birthCountry: string; // ISO alpha-2
  nationality: string; // ISO alpha-2
  residenceCountry: string; // ISO alpha-2
  docType: "passport" | "identity_card" | "drivers_license" | "residence_permit";
  docNumber: string;
  docIssuingCountry: string; // ISO alpha-2
  isMinor: boolean;
  /** True for the first adult in the group (lead guest / intestatario). */
  isLeadGuest: boolean;
}

export interface ComplianceBooking {
  bookingRef: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  nights: number;
  propertyName: string;
  propertyAddress: string;
  guests: ComplianceGuest[];
}

export interface ComplianceValidationError {
  guestName: string;
  missingFields: string[];
}
