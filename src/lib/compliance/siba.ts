/**
 * SIBA XML generator for Portugal.
 *
 * SIBA (Sistema de Informação para os Bens e Alojamentos) is the Portuguese
 * police registration system for foreign overnight guests (non-PT nationals).
 * Spec: SEF / SIBA XML schema v2.0 (2023).
 *
 * Only foreign guests (nationality != "PT") are included — Portuguese nationals
 * are exempt from the registration requirement.
 *
 * Doc type mapping (SIBA codes):
 *   passport         → PASS
 *   identity_card    → BI
 *   drivers_license  → OUT  (no specific SIBA code — generic "other")
 *   residence_permit → OUT
 */

import type { ComplianceBooking, ComplianceGuest, ComplianceValidationError } from "./types";

// ── Doc type mapping ──────────────────────────────────────────────────────────

const DOC_TYPE_MAP: Record<string, string> = {
  passport: "PASS",
  identity_card: "BI",
  drivers_license: "OUT",
  residence_permit: "OUT",
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Escape XML special characters. */
function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Convert ISO date "YYYY-MM-DD" → "DD/MM/YYYY".
 * Returns empty string for null/invalid.
 */
function isoToDDMMYYYY(iso: string | undefined | null): string {
  if (!iso || iso.length < 10) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d}/${m}/${y}`;
}

// ── Validation ────────────────────────────────────────────────────────────────

const REQUIRED_FIELDS: Array<{ key: keyof ComplianceGuest; label: string }> = [
  { key: "sex", label: "sex" },
  { key: "docType", label: "docType" },
  { key: "docNumber", label: "docNumber" },
  { key: "birthDate", label: "birthDate" },
  { key: "nationality", label: "nationality" },
];

function validateGuest(guest: ComplianceGuest): string[] {
  const missing: string[] = [];
  for (const { key, label } of REQUIRED_FIELDS) {
    const val = guest[key];
    if (val === null || val === undefined || val === "") {
      missing.push(label);
    }
  }
  return missing;
}

// ── Public API ────────────────────────────────────────────────────────────────

export interface SibaResult {
  content: string;
  errors: ComplianceValidationError[];
}

/**
 * Generate a SIBA XML file for a single booking.
 *
 * Only non-PT guests are included.  Returns validation errors for guests
 * with missing required fields; those guests are still emitted so the host
 * can identify and patch them before uploading to the SEF portal.
 */
export function generateSibaXml(booking: ComplianceBooking): SibaResult {
  const errors: ComplianceValidationError[] = [];
  const registros: string[] = [];

  const foreignGuests = booking.guests.filter(
    (g) => (g.nationality ?? "").toUpperCase() !== "PT"
  );

  for (const guest of foreignGuests) {
    const missingFields = validateGuest(guest);
    if (missingFields.length > 0) {
      errors.push({
        guestName: `${guest.firstName ?? ""} ${guest.lastName ?? ""}`.trim() || "Unknown",
        missingFields,
      });
    }

    const fullName = xmlEscape(
      `${(guest.lastName ?? "").toUpperCase()} ${(guest.firstName ?? "").toUpperCase()}`.trim()
    );
    const tipoDoc = DOC_TYPE_MAP[guest.docType] ?? "OUT";
    const numDoc = xmlEscape(guest.docNumber ?? "");
    const paisEmissao = xmlEscape((guest.docIssuingCountry ?? "").toUpperCase());
    const paisNac = xmlEscape((guest.nationality ?? "").toUpperCase());
    const dataNasc = isoToDDMMYYYY(guest.birthDate);
    const dataEntrada = isoToDDMMYYYY(booking.checkIn);
    const dataSaida = isoToDDMMYYYY(booking.checkOut);
    const sexo = guest.sex === "M" ? "M" : guest.sex === "F" ? "F" : "";

    registros.push(
      `  <REGISTO` +
      ` DataEntrada="${dataEntrada}"` +
      ` DataSaida="${dataSaida}"` +
      ` NumNoites="${booking.nights}"` +
      ` TipoDoc="${tipoDoc}"` +
      ` NumDoc="${numDoc}"` +
      ` PaisEmissao="${paisEmissao}"` +
      ` PaisNac="${paisNac}"` +
      ` DataNasc="${dataNasc}"` +
      ` Nome="${fullName}"` +
      ` Sexo="${sexo}"` +
      `/>`
    );
  }

  const propertyName = xmlEscape(booking.propertyName);

  const content =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<SIBA xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n` +
    `  <ESTABELECIMENTO NomeEstab="${propertyName}" NIF=""/>\n` +
    registros.join("\n") +
    (registros.length > 0 ? "\n" : "") +
    `</SIBA>\n`;

  return { content, errors };
}
