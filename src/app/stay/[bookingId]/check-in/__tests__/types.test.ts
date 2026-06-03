/**
 * Wizard pure-function helpers (#243). Tests the FE-side types and
 * validation rules without rendering React. Mirrors the repo style
 * (vitest unit, no DOM).
 *
 * The reverse direction — server-side extract-doc → JSON contract → these
 * helpers — is covered by extract-document-fields.test.ts.
 */

import { describe, expect, it } from "vitest";
import {
  STEP_ORDER,
  emptyGuest,
  guestFromExtraction,
  isGuestComplete,
  type ExtractDocResponse,
} from "../types";

describe("STEP_ORDER", () => {
  it("contains exactly the active wizard steps in order (share dropped — now a dashboard route)", () => {
    expect(STEP_ORDER).toEqual([
      "upload",
      "selfie",
      "verify",
      "consent",
      "save",
      "success",
    ]);
  });
});

describe("emptyGuest", () => {
  it("returns a guest with all required fields blank and adult by default", () => {
    const g = emptyGuest();
    expect(g.isMinor).toBe(false);
    expect(g.firstName).toBe("");
    expect(g.lastName).toBe("");
    expect(g.sex).toBe("");
    expect(g.birthDate).toBe("");
    expect(g.nationality).toBe("");
    expect(g.docType).toBe("");
    expect(g.documentId).toBeNull();
    expect(g.extractedSnapshot).toBeNull();
  });
});

describe("guestFromExtraction", () => {
  function fullExtraction(): ExtractDocResponse {
    return {
      extracted: {
        firstName: "Mario",
        lastName: "Rossi",
        sex: "M",
        birthDate: "1990-01-15",
        birthPlaceCountry: "IT",
        nationality: "IT",
        docType: "identity_card",
        docNumber: "CA1234567",
        docIssuingCountry: "IT",
      },
      confidence: "high",
      documentId: "doc-uuid-1",
      faceMatch: null,
      liveness: null,
    };
  }

  it("maps every extracted field onto the WizardGuest shape", () => {
    const g = guestFromExtraction(fullExtraction());
    expect(g.firstName).toBe("Mario");
    expect(g.lastName).toBe("Rossi");
    expect(g.sex).toBe("M");
    expect(g.birthDate).toBe("1990-01-15");
    expect(g.birthPlaceCountry).toBe("IT");
    expect(g.nationality).toBe("IT");
    expect(g.docType).toBe("identity_card");
    expect(g.docNumber).toBe("CA1234567");
    expect(g.docIssuingCountry).toBe("IT");
    expect(g.documentId).toBe("doc-uuid-1");
    expect(g.extractedSnapshot).toEqual(fullExtraction().extracted);
  });

  it("preserves nulls as empty strings (form-friendly defaults)", () => {
    // Partial extraction — AI couldn't read residence country, doc number.
    const partial: ExtractDocResponse = {
      extracted: {
        firstName: "Sofia",
        lastName: "Garcia",
        sex: "F",
        birthDate: "1992-06-20",
        birthPlaceCountry: null,
        nationality: "ES",
        docType: "passport",
        docNumber: null,
        docIssuingCountry: null,
      },
      confidence: "medium",
      documentId: "doc-uuid-2",
      faceMatch: null,
      liveness: null,
    };
    const g = guestFromExtraction(partial);
    expect(g.docNumber).toBe("");
    expect(g.docIssuingCountry).toBe("");
    expect(g.birthPlaceCountry).toBe("");
    // Residence country is never extracted (not on most docs), always blank.
    expect(g.residenceCountry).toBe("");
  });

  it("retains the original AI extraction in extractedSnapshot for audit", () => {
    const ex = fullExtraction();
    const g = guestFromExtraction(ex);
    // Snapshot is a copy — mutating the wizard guest's fields shouldn't
    // leak back into the audit record.
    g.docNumber = "USER-EDITED";
    expect(g.extractedSnapshot?.docNumber).toBe("CA1234567");
  });
});

describe("isGuestComplete", () => {
  function fullAdult() {
    return {
      ...emptyGuest(),
      firstName: "Mario",
      lastName: "Rossi",
      birthDate: "1990-01-15",
      nationality: "IT",
      sex: "M" as const,
      birthPlaceCountry: "IT",
      residenceCountry: "IT",
      docType: "passport" as const,
      docNumber: "XYZ123",
      docIssuingCountry: "IT",
    };
  }

  it("returns true for an adult with every TULPS field set", () => {
    expect(isGuestComplete(fullAdult())).toBe(true);
  });

  it("returns true for a minor with only anagraphic fields", () => {
    const minor = {
      ...emptyGuest(),
      isMinor: true,
      firstName: "Luca",
      lastName: "Rossi",
      birthDate: "2015-03-10",
      nationality: "IT",
      // Adult-only fields stay empty — minor doesn't need them.
    };
    expect(isGuestComplete(minor)).toBe(true);
  });

  it("returns false when an adult is missing doc fields", () => {
    const g = fullAdult();
    g.docNumber = "";
    expect(isGuestComplete(g)).toBe(false);
  });

  it("returns false when sex is missing for an adult", () => {
    const g = { ...fullAdult(), sex: "" as const };
    expect(isGuestComplete(g)).toBe(false);
  });

  it("returns false when anagraphic fields are missing", () => {
    const g = fullAdult();
    g.firstName = "";
    expect(isGuestComplete(g)).toBe(false);
  });

  it("returns false for a minor missing birth_date", () => {
    expect(
      isGuestComplete({
        ...emptyGuest(),
        isMinor: true,
        firstName: "Luca",
        lastName: "Rossi",
        nationality: "IT",
        birthDate: "",
      }),
    ).toBe(false);
  });
});
