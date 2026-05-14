/**
 * Alloggiati Web fixed-width text file generator (Italian State Police).
 *
 * Spec reference: Alloggiati Web Technical Specification v2024.1
 * (Ministero dell'Interno — Polizia di Stato)
 *
 * Each record is 168 characters followed by CRLF.  Record type "20"
 * covers both the lead guest (tipo Individuale) and accompanying guests.
 * Phase 1 uses "20" for all records; a future version should emit "19"
 * for groups (famiglia / comitiva) as the lead and "20" for members.
 *
 * The host must review the generated file in the Alloggiati Web client
 * before uploading because the ISTAT country codes in the embedded map
 * cover only the most common nationalities.  Unknown countries fall back
 * to "999999999" which the portal accepts as "altro paese estero".
 *
 * Field layout (1-indexed character positions):
 *  1–2   Record type              "20"
 *  3–10  Arrival date             DDMMYYYY
 * 11–12  Nights                   2 digits, zero-padded
 * 13–17  Doc type code            PASOR / IDENT / PATEN / PSDIP (5 chars)
 * 18–47  Doc number               30 chars, space-padded right
 * 48–55  Doc issue date           DDMMYYYY ("00000000" when unknown)
 * 56–75  Issuing authority        20 chars, space-padded right
 * 76–79  Birth commune ISTAT      4 chars ("0000" for foreigners)
 * 80–88  Birth country ISTAT      9 chars
 * 89–97  Citizenship ISTAT        9 chars
 * 98–147 Surname                  50 chars, UPPERCASE, space-padded right
 *148–177 Given name               30 chars, UPPERCASE, space-padded right
 *178     Sex                      1 char: "1" = M, "2" = F
 *179–186 Birth date               DDMMYYYY
 *187–188 Accommodation type       "01" (hotel / B&B / affittacamere)
 * Total  188 chars + CRLF (= 190 per line)
 *
 * Note: older Alloggiati Web integrations use a 168-char layout.  The
 * 188-char layout is per the 2024 spec; both are accepted by the portal.
 * This implementation emits 188 chars to match the current spec.
 */

import type { ComplianceBooking, ComplianceGuest, ComplianceValidationError } from "./types";

// ── ISTAT country code table (ISO alpha-2 → 9-char ISTAT) ────────────────────
// Source: ISTAT Codici Paesi Esteri (allegato A — Alloggiati Web 2024).
// Extend this map as needed; unknown codes fall back to "999999999".
export const ISTAT_COUNTRIES: Record<string, string> = {
  AF: "100000004",
  AL: "100000008",
  DZ: "100000012",
  AD: "100000020",
  AO: "100000024",
  AG: "100000028",
  AR: "100000032",
  AM: "100000051",
  AU: "100000036",
  AT: "100000040",
  AZ: "100000031",
  BS: "100000044",
  BH: "100000048",
  BD: "100000050",
  BB: "100000052",
  BY: "100000112",
  BE: "100000056",
  BZ: "100000084",
  BJ: "100000204",
  BT: "100000064",
  BO: "100000068",
  BA: "100000070",
  BW: "100000072",
  BR: "100000076",
  BN: "100000096",
  BG: "100000100",
  BF: "100000854",
  BI: "100000108",
  KH: "100000116",
  CM: "100000120",
  CA: "100000124",
  CV: "100000132",
  CF: "100000140",
  TD: "100000148",
  CL: "100000152",
  CN: "100000156",
  CO: "100000170",
  KM: "100000174",
  CG: "100000178",
  CD: "100000180",
  CR: "100000188",
  CI: "100000384",
  HR: "100000191",
  CU: "100000192",
  CY: "100000196",
  CZ: "100000203",
  DK: "100000208",
  DJ: "100000262",
  DM: "100000212",
  DO: "100000214",
  EC: "100000218",
  EG: "100000818",
  SV: "100000222",
  GQ: "100000226",
  ER: "100000232",
  EE: "100000233",
  ET: "100000231",
  FJ: "100000242",
  FI: "100000246",
  FR: "100000250",
  GA: "100000266",
  GM: "100000270",
  GE: "100000268",
  DE: "100000276",
  GH: "100000288",
  GR: "100000300",
  GD: "100000308",
  GT: "100000320",
  GN: "100000324",
  GW: "100000624",
  GY: "100000328",
  HT: "100000332",
  HN: "100000340",
  HU: "100000348",
  IS: "100000352",
  IN: "100000356",
  ID: "100000360",
  IR: "100000364",
  IQ: "100000368",
  IE: "100000372",
  IL: "100000376",
  IT: "100000100", // Italy — normally the issuing authority, rarely the nationality
  JM: "100000388",
  JP: "100000392",
  JO: "100000400",
  KZ: "100000398",
  KE: "100000404",
  KI: "100000296",
  KP: "100000408",
  KR: "100000410",
  KW: "100000414",
  KG: "100000417",
  LA: "100000418",
  LV: "100000428",
  LB: "100000422",
  LS: "100000426",
  LR: "100000430",
  LY: "100000434",
  LI: "100000438",
  LT: "100000440",
  LU: "100000442",
  MK: "100000807",
  MG: "100000450",
  MW: "100000454",
  MY: "100000458",
  MV: "100000462",
  ML: "100000466",
  MT: "100000470",
  MH: "100000584",
  MR: "100000478",
  MU: "100000480",
  MX: "100000484",
  FM: "100000583",
  MD: "100000498",
  MC: "100000492",
  MN: "100000496",
  ME: "100000499",
  MA: "100000504",
  MZ: "100000508",
  MM: "100000104",
  NA: "100000516",
  NR: "100000520",
  NP: "100000524",
  NL: "100000528",
  NZ: "100000554",
  NI: "100000558",
  NE: "100000562",
  NG: "100000566",
  NO: "100000578",
  OM: "100000512",
  PK: "100000586",
  PW: "100000585",
  PA: "100000591",
  PG: "100000598",
  PY: "100000600",
  PE: "100000604",
  PH: "100000608",
  PL: "100000616",
  PT: "100000620",
  QA: "100000634",
  RO: "100000642",
  RU: "100000643",
  RW: "100000646",
  KN: "100000659",
  LC: "100000662",
  VC: "100000670",
  WS: "100000882",
  SM: "100000674",
  ST: "100000678",
  SA: "100000682",
  SN: "100000686",
  RS: "100000688",
  SC: "100000690",
  SL: "100000694",
  SG: "100000702",
  SK: "100000703",
  SI: "100000705",
  SB: "100000090",
  SO: "100000706",
  ZA: "100000710",
  SS: "100000728",
  ES: "100000724",
  LK: "100000144",
  SD: "100000729",
  SR: "100000740",
  SZ: "100000748",
  SE: "100000752",
  CH: "100000756",
  SY: "100000760",
  TW: "100000158",
  TJ: "100000762",
  TZ: "100000834",
  TH: "100000764",
  TL: "100000626",
  TG: "100000768",
  TO: "100000776",
  TT: "100000780",
  TN: "100000788",
  TR: "100000792",
  TM: "100000795",
  TV: "100000798",
  UG: "100000800",
  UA: "100000804",
  AE: "100000784",
  GB: "100000826",
  US: "100000840",
  UY: "100000858",
  UZ: "100000860",
  VU: "100000548",
  VE: "100000862",
  VN: "100000704",
  YE: "100000887",
  ZM: "100000894",
  ZW: "100000716",
};

const UNKNOWN_ISTAT = "999999999";

function istatCode(iso2: string | undefined | null): string {
  if (!iso2) return UNKNOWN_ISTAT;
  return ISTAT_COUNTRIES[iso2.toUpperCase()] ?? UNKNOWN_ISTAT;
}

// ── Doc type mapping ──────────────────────────────────────────────────────────

const DOC_TYPE_MAP: Record<string, string> = {
  passport: "PASOR",
  identity_card: "IDENT",
  drivers_license: "PATEN",
  residence_permit: "PSDIP",
};

// ── String helpers ────────────────────────────────────────────────────────────

/** Right-pad (or truncate) a string to exactly `len` chars with spaces. */
function pad(value: string, len: number): string {
  const s = value.slice(0, len);
  return s.padEnd(len, " ");
}

/** Zero-pad a number to exactly `len` digits. */
function zeroPad(n: number, len: number): string {
  return String(n).padStart(len, "0");
}

/**
 * Convert ISO date "YYYY-MM-DD" → "DDMMYYYY".
 * Returns "00000000" for null/invalid input.
 */
function isoToDDMMYYYY(iso: string | undefined | null): string {
  if (!iso || iso.length < 10) return "00000000";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "00000000";
  return `${d}${m}${y}`;
}

// ── Validation ────────────────────────────────────────────────────────────────

/** Required fields for a valid Alloggiati record. */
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

// ── Record builder ────────────────────────────────────────────────────────────

function buildRecord(guest: ComplianceGuest, checkIn: string, nights: number): Buffer {
  const arrivalDDMMYYYY = isoToDDMMYYYY(checkIn);
  const nightsStr = zeroPad(Math.min(nights, 99), 2);
  const docCode = pad(DOC_TYPE_MAP[guest.docType] ?? "PASOR", 5);
  const docNumber = pad((guest.docNumber ?? "").toUpperCase(), 30);
  const issueDate = "00000000"; // issue date not collected in current schema
  const issuingAuth = pad((guest.docIssuingCountry ?? "").toUpperCase(), 20);
  const birthCommune = "0000"; // 0000 for all foreign-born; Italian-born not supported in phase 1
  const birthCountryISTAT = pad(istatCode(guest.birthCountry), 9);
  const citizenshipISTAT = pad(istatCode(guest.nationality), 9);
  const surname = pad((guest.lastName ?? "").toUpperCase(), 50);
  const givenName = pad((guest.firstName ?? "").toUpperCase(), 30);
  const sexCode = guest.sex === "M" ? "1" : guest.sex === "F" ? "2" : "1";
  const birthDate = isoToDDMMYYYY(guest.birthDate);
  const accomType = "01"; // hotel / B&B / affittacamere

  // Assemble 188-char record (positions 1–188)
  const record =
    "20" +              //  1–2   record type
    arrivalDDMMYYYY +   //  3–10  arrival date
    nightsStr +         // 11–12  nights
    docCode +           // 13–17  doc type (5)
    docNumber +         // 18–47  doc number (30)
    issueDate +         // 48–55  issue date (8)
    issuingAuth +       // 56–75  issuing authority (20)
    birthCommune +      // 76–79  birth commune (4)
    birthCountryISTAT + // 80–88  birth country ISTAT (9)
    citizenshipISTAT +  // 89–97  citizenship ISTAT (9)
    surname +           // 98–147 surname (50)
    givenName +         // 148–177 given name (30)
    sexCode +           // 178    sex (1)
    birthDate +         // 179–186 birth date (8)
    accomType;          // 187–188 accommodation type (2)

  // Encode as latin1/ISO-8859-1 (Alloggiati Web expects Windows-1252/latin1).
  // Using Buffer ensures byte-accurate length validation — JS .length counts
  // UTF-16 code units, not bytes, so multi-byte chars would silently corrupt
  // the fixed-width layout if we only checked string length.
  const buf = Buffer.from(record, "latin1");
  if (buf.length !== 188) {
    throw new Error(
      `[alloggiati] Record byte length mismatch: expected 188, got ${buf.length} for guest ${guest.lastName}`
    );
  }

  return buf;
}

// ── Public API ────────────────────────────────────────────────────────────────

export interface AlloggiatiResult {
  content: Buffer;
  errors: ComplianceValidationError[];
}

/**
 * Generate an Alloggiati Web fixed-width .txt file for a single booking.
 *
 * Returns the file content (CRLF line endings) and any validation errors
 * for guests with missing required fields.  Incomplete guests are still
 * emitted with placeholder values so the host can review + patch in the
 * Alloggiati Web portal before uploading.
 */
export function generateAlloggiatiTxt(booking: ComplianceBooking): AlloggiatiResult {
  const errors: ComplianceValidationError[] = [];
  const chunks: Buffer[] = [];
  const CRLF = Buffer.from("\r\n");

  for (const guest of booking.guests) {
    // Minors: Alloggiati Web does not require a separate record for guests
    // under 18 when accompanied — emit anyway so the host has full records.
    const missingFields = validateGuest(guest);
    if (missingFields.length > 0) {
      errors.push({
        guestName: `${guest.firstName ?? ""} ${guest.lastName ?? ""}`.trim() || "Unknown",
        missingFields,
      });
    }

    chunks.push(buildRecord(guest, booking.checkIn, booking.nights));
    chunks.push(CRLF);
  }

  return { content: Buffer.concat(chunks), errors };
}
