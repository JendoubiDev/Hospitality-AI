import { describe, expect, it } from "vitest";
import { deriveUnitTerm, getUnitForms } from "../unit-lexicon";

const P = (propertyType: string, room: number, unit: number) => ({
  propertyType: propertyType as never,
  unitKinds: { room, unit },
});

describe("deriveUnitTerm", () => {
  it("all rooms → room", () => {
    expect(deriveUnitTerm([P("bnb", 4, 0)])).toBe("room");
  });
  it("all units on apartment properties → apartment", () => {
    expect(deriveUnitTerm([P("apartment", 0, 3)])).toBe("apartment");
  });
  it("all units on a villa → accommodation", () => {
    expect(deriveUnitTerm([P("villa", 0, 1)])).toBe("accommodation");
  });
  it("mixed kinds in one property → accommodation", () => {
    expect(deriveUnitTerm([P("farm_stay", 4, 1)])).toBe("accommodation");
  });
  it("aggregate scope, homogeneous apartments → apartment", () => {
    expect(deriveUnitTerm([P("apartment", 0, 2), P("apartment", 0, 1)])).toBe("apartment");
  });
  it("aggregate scope, B&B + apartments → accommodation", () => {
    expect(deriveUnitTerm([P("bnb", 3, 0), P("apartment", 0, 2)])).toBe("accommodation");
  });
  it("0 units: falls back to property_type default", () => {
    expect(deriveUnitTerm([P("bnb", 0, 0)])).toBe("room");
    expect(deriveUnitTerm([P("apartment", 0, 0)])).toBe("apartment");
    expect(deriveUnitTerm([P("villa", 0, 0)])).toBe("accommodation");
  });
  it("empty scope → accommodation", () => {
    expect(deriveUnitTerm([])).toBe("accommodation");
  });
});

describe("getUnitForms", () => {
  it("declines per locale with capitals and indefinite article", () => {
    expect(getUnitForms("room", "it")).toEqual({
      singular: "camera", plural: "camere",
      singularCap: "Camera", pluralCap: "Camere",
      indef: "una camera", indefCap: "Una camera",
    });
    expect(getUnitForms("apartment", "de").indef).toBe("eine Wohnung");
    expect(getUnitForms("accommodation", "fr").plural).toBe("logements");
    expect(getUnitForms("apartment", "en").indef).toBe("an apartment");
  });
});
