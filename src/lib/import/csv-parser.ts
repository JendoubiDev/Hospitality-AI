export interface ParsedRow {
  [key: string]: string;
}

export interface ParseResult {
  headers: string[];
  rows: ParsedRow[];
  totalRows: number;
}

export function parseCSV(text: string): ParseResult {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length === 0) return { headers: [], rows: [], totalRows: 0 };

  // Parse header
  const headers = parseLine(lines[0]);

  // Parse rows
  const rows: ParsedRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseLine(lines[i]);
    if (values.length === 0 || values.every((v) => !v.trim())) continue;

    const row: ParsedRow = {};
    headers.forEach((header, j) => {
      row[header] = (values[j] || "").trim();
    });
    rows.push(row);
  }

  return { headers, rows, totalRows: rows.length };
}

function parseLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((char === "," || char === ";") && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// Auto-detect column mapping
export function autoMapColumns(
  headers: string[],
  targetFields: { key: string; labels: string[] }[]
): Record<string, string> {
  const mapping: Record<string, string> = {};

  for (const field of targetFields) {
    const match = headers.find((h) => {
      const lower = h.toLowerCase().replace(/[_\-\s]+/g, "");
      return field.labels.some((label) => lower.includes(label.toLowerCase().replace(/[_\-\s]+/g, "")));
    });
    if (match) {
      mapping[field.key] = match;
    }
  }

  return mapping;
}

// Guest field definitions for auto-mapping
export const GUEST_FIELDS = [
  { key: "name", labels: ["name", "fullname", "guest", "nome", "naam"] },
  { key: "email", labels: ["email", "mail", "e-mail"] },
  { key: "phone", labels: ["phone", "tel", "mobile", "telefono", "telefon"] },
  { key: "language", labels: ["language", "lang", "lingua", "sprache", "langue"] },
  { key: "notes", labels: ["notes", "note", "comment", "notizen", "remarque"] },
];

// Booking field definitions
export const BOOKING_FIELDS = [
  { key: "guest_email", labels: ["email", "guestemail", "guest_email", "mail"] },
  { key: "room_name", labels: ["room", "roomname", "room_name", "camera", "zimmer", "chambre"] },
  { key: "check_in", labels: ["checkin", "check_in", "arrival", "arrivo", "anreise"] },
  { key: "check_out", labels: ["checkout", "check_out", "departure", "partenza", "abreise"] },
  { key: "status", labels: ["status", "stato"] },
  { key: "total", labels: ["total", "amount", "price", "totale", "betrag", "montant"] },
  { key: "booking_ref", labels: ["ref", "reference", "booking_ref", "confirmation", "riferimento"] },
];

// Room field definitions
export const ROOM_FIELDS = [
  { key: "name", labels: ["name", "roomname", "room_name", "nome", "zimmer"] },
  { key: "type", labels: ["type", "category", "tipo", "typ"] },
  { key: "price", labels: ["price", "rate", "prezzo", "preis", "prix"] },
  { key: "max_guests", labels: ["maxguests", "max_guests", "capacity", "guests", "ospiti", "gaste"] },
  { key: "amenities", labels: ["amenities", "features", "servizi", "ausstattung"] },
  { key: "description", labels: ["description", "desc", "descrizione", "beschreibung"] },
];
