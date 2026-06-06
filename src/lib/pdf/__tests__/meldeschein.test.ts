import { describe, it, expect } from "vitest";
import { buildMeldescheinModel, generateMeldescheinPdf } from "../meldeschein";
import type { ComplianceBooking } from "@/lib/compliance/types";

const BOOKING: ComplianceBooking = {
  bookingRef: "CS-TEST1234",
  checkIn: "2026-06-11",
  checkOut: "2026-06-13",
  nights: 2,
  propertyName: "B&B Galati",
  propertyAddress: "Bahnhofstrasse 1, 3011 Bern",
  guests: [
    {
      firstName: "Mario", lastName: "Rossi", sex: "M", birthDate: "1984-05-01",
      birthCountry: "IT", nationality: "IT", residenceCountry: "CH",
      docType: "passport", docNumber: "YA1234567", docIssuingCountry: "IT",
      isMinor: false, isLeadGuest: true,
    },
    {
      firstName: "Lina", lastName: "Rossi", sex: "F", birthDate: "2018-03-09",
      birthCountry: "CH", nationality: "IT", residenceCountry: "CH",
      docType: "identity_card", docNumber: "CA9876543", docIssuingCountry: "IT",
      isMinor: true, isLeadGuest: false,
    },
  ],
};

describe("buildMeldescheinModel", () => {
  it("maps booking + guests to form rows", () => {
    const m = buildMeldescheinModel(BOOKING, { canton: "BE" });
    expect(m.property).toEqual({ name: "B&B Galati", address: "Bahnhofstrasse 1, 3011 Bern", canton: "BE" });
    expect(m.stay).toEqual({ checkIn: "11.06.2026", checkOut: "13.06.2026", nights: 2, bookingRef: "CS-TEST1234" });
    expect(m.guests).toHaveLength(2);
    expect(m.guests[0]).toEqual({
      name: "Rossi Mario", birthDate: "01.05.1984", nationality: "IT",
      document: "Reisepass / Passeport · YA1234567", lead: true,
    });
    expect(m.guests[1].document).toBe("Identitaetskarte / Carte d'identite · CA9876543");
  });
  it("formats dates dd.mm.yyyy (Swiss convention)", () => {
    const m = buildMeldescheinModel(BOOKING, { canton: "ZH" });
    expect(m.stay.checkIn).toBe("11.06.2026");
  });
  it("tolerates missing canton and missing doc number", () => {
    const noDoc = { ...BOOKING, guests: [{ ...BOOKING.guests[0], docNumber: "" }] };
    const m = buildMeldescheinModel(noDoc, { canton: "" });
    expect(m.property.canton).toBe("");
    expect(m.guests[0].document).toContain("—");
  });
});

describe("generateMeldescheinPdf", () => {
  it("produces a non-trivial PDF buffer", async () => {
    const buf = await generateMeldescheinPdf(buildMeldescheinModel(BOOKING, { canton: "BE" }));
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
