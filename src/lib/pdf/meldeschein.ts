// Swiss guest-registration form (Meldeschein) — assisted export, no auto-submit.
// One generic bilingual (DE/FR) A4 form per booking, built from the
// authority-agnostic ComplianceBooking (same source as the Alloggiati txt).
// Canton-specific templates are out of scope v1; hosts submit this per their
// commune/canton rules (spec 2026-06-06, sub-project 4).
//
// NOTE: pdf-lib's WinAnsi encoder does not support ä/ö/ü/é/è in StandardFonts.
// Labels using those characters are replaced with ASCII equivalents:
//   Identitätskarte → Identitaetskarte
//   Führerausweis   → Fuhrerausweis
//   Aufenthaltsbewilligung → Aufenthaltsbewilligung (no umlauts — safe)
//   Séjour          → Sejour
//   Établissement   → Etablissement
//   Départ          → Depart
//   Déclaration     → Declaration
//   Arrivée         → Arrivee
//   prénom          → prenom
//   Hôte            → Hote
// French accented characters in document-type labels: stripped inline.

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ComplianceBooking } from "@/lib/compliance/types";

// ASCII-safe bilingual DE/FR document-type labels (WinAnsi fallback)
const DOC_LABELS: Record<string, string> = {
  passport: "Reisepass / Passeport",
  identity_card: "Identitaetskarte / Carte d'identite",
  drivers_license: "Fuhrerausweis / Permis de conduire",
  residence_permit: "Aufenthaltsbewilligung / Permis de sejour",
};

export interface MeldescheinModel {
  property: { name: string; address: string; canton: string };
  stay: { checkIn: string; checkOut: string; nights: number; bookingRef: string };
  guests: Array<{ name: string; birthDate: string; nationality: string; document: string; lead: boolean }>;
}

function chDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}.${m}.${y}` : iso;
}

export function buildMeldescheinModel(
  booking: ComplianceBooking,
  opts: { canton: string },
): MeldescheinModel {
  return {
    property: { name: booking.propertyName, address: booking.propertyAddress, canton: opts.canton },
    stay: {
      checkIn: chDate(booking.checkIn),
      checkOut: chDate(booking.checkOut),
      nights: booking.nights,
      bookingRef: booking.bookingRef,
    },
    guests: booking.guests.map((g) => ({
      name: `${g.lastName} ${g.firstName}`.trim(),
      birthDate: chDate(g.birthDate),
      nationality: g.nationality || "—",
      document: `${DOC_LABELS[g.docType] ?? g.docType ?? "—"} · ${g.docNumber || "—"}`,
      lead: g.isLeadGuest,
    })),
  };
}

export async function generateMeldescheinPdf(model: MeldescheinModel): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const black = rgb(0.1, 0.1, 0.1);
  const gray = rgb(0.45, 0.45, 0.45);
  const L = 50, R = 545;
  let y = 790;

  const text = (s: string, opts: { x?: number; size?: number; bold?: boolean; color?: ReturnType<typeof rgb> } = {}) => {
    page.drawText(s, { x: opts.x ?? L, y, font: opts.bold ? bold : font, size: opts.size ?? 10, color: opts.color ?? black });
  };
  const hr = () => { page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) }); };

  // Title (ASCII-safe: no accented chars in StandardFonts WinAnsi)
  text("Meldeschein / Bulletin d'arrivee", { size: 18, bold: true }); y -= 16;
  text("Gaestemeldung Beherbergungsbetrieb / Declaration des hotes", { size: 10, color: gray }); y -= 24;
  hr(); y -= 20;

  // Property
  text("Betrieb / Etablissement", { size: 8, color: gray }); y -= 13;
  text(model.property.name, { bold: true, size: 12 }); y -= 14;
  text(model.property.address); y -= 14;
  if (model.property.canton) { text(`Kanton / Canton: ${model.property.canton}`); y -= 14; }
  y -= 8; hr(); y -= 20;

  // Stay
  text("Aufenthalt / Sejour", { size: 8, color: gray }); y -= 13;
  text(`Ankunft / Arrivee: ${model.stay.checkIn}`); text(`Abreise / Depart: ${model.stay.checkOut}`, { x: 250 }); y -= 14;
  text(`Naechte / Nuits: ${model.stay.nights}`); text(`Referenz: ${model.stay.bookingRef}`, { x: 250 }); y -= 14;
  y -= 8; hr(); y -= 20;

  // Guests
  text("Gaeste / Hotes", { size: 8, color: gray }); y -= 16;
  text("Name, Vorname / Nom, prenom", { size: 8, bold: true });
  text("Geburtsdatum", { x: 240, size: 8, bold: true });
  text("Nationalitaet", { x: 330, size: 8, bold: true });
  text("Ausweis / Document", { x: 395, size: 8, bold: true });
  y -= 6; hr(); y -= 14;
  for (const g of model.guests) {
    text(g.lead ? `${g.name} *` : g.name, { size: 9 });
    text(g.birthDate, { x: 240, size: 9 });
    text(g.nationality, { x: 330, size: 9 });
    text(g.document, { x: 395, size: 8 });
    y -= 16;
    if (y < 120) break; // generic form; >40 guests is out of scope
  }
  y -= 4;
  text("* Hauptgast / Hote principal", { size: 7, color: gray }); y -= 30;
  hr(); y -= 30;

  text("Unterschrift Gast / Signature de l'hote: ____________________________", { size: 9 }); y -= 24;
  text("Unterschrift Betrieb / Signature de l'etablissement: ____________________________", { size: 9 }); y -= 24;
  text(`Erstellt mit Bedly · ${model.stay.bookingRef}`, { size: 7, color: gray });

  return Buffer.from(await doc.save());
}
