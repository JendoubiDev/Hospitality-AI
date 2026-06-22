import { describe, it, expect } from "vitest";
import { composeStayTerms } from "../compose-terms";

describe("composeStayTerms", () => {
  it("composes standard terms + house rules + cancellation with localized headers", () => {
    const out = composeStayTerms({
      locale: "it",
      houseRules: "Niente feste",
      cancellationText: "Rimborso completo fino a 48h prima",
    });
    expect(out).toContain("TERMINI DEL SOGGIORNO");
    expect(out).toContain("REGOLE DELLA CASA\nNiente feste");
    expect(out).toContain("POLITICA DI CANCELLAZIONE\nRimborso completo fino a 48h prima");
  });

  it("uses the host override in place of the standard clause block", () => {
    const out = composeStayTerms({ locale: "en", override: "MY CUSTOM TERMS", houseRules: "No pets" });
    expect(out).toContain("MY CUSTOM TERMS");
    expect(out).not.toContain("STAY TERMS");
    expect(out).toContain("HOUSE RULES\nNo pets");
  });

  it("omits empty sections", () => {
    const out = composeStayTerms({ locale: "en" });
    expect(out).toContain("STAY TERMS");
    expect(out).not.toContain("HOUSE RULES");
    expect(out).not.toContain("CANCELLATION POLICY");
  });

  it("falls back to en for an unknown locale", () => {
    const out = composeStayTerms({ locale: "es" as never });
    expect(out).toContain("STAY TERMS");
  });
});
