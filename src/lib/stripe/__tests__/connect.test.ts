import { describe, it, expect } from "vitest";
import { deriveAccountCountry, deriveOnboardingStatus } from "../connect";

describe("deriveAccountCountry", () => {
  it.each([
    ["Via Roma 1, 50123 Firenze, Italy", "IT"],
    ["Talstrasse 10, 8001 Zürich, Switzerland", "CH"],
    ["Rue de Rivoli 10, 75001 Paris, France", "FR"],
    ["Marienplatz 1, München, Deutschland", "DE"],
    ["221B Baker Street, London, United Kingdom", "GB"],
    ["Keizersgracht 1, Amsterdam, Netherlands", "NL"],
    ["500 5th Ave, New York, USA", "US"],
  ])("recognises %s as %s", (address, expected) => {
    expect(deriveAccountCountry(address)).toBe(expected);
  });

  it("handles local-language country names", () => {
    expect(deriveAccountCountry("Bahnhofstrasse, Zürich, Schweiz")).toBe("CH");
    expect(deriveAccountCountry("Via Dante, Milano, Italia")).toBe("IT");
    expect(deriveAccountCountry("Calle Gran Via, Madrid, España")).toBe("ES");
  });

  it("falls back to CH when address is empty or unknown", () => {
    expect(deriveAccountCountry(null)).toBe("CH");
    expect(deriveAccountCountry(undefined)).toBe("CH");
    expect(deriveAccountCountry("")).toBe("CH");
    expect(deriveAccountCountry("Mars colony, Olympus Mons")).toBe("CH");
  });

  it("prefers the tail of the address when multiple tokens match", () => {
    // "de" appears inside "de la Paz" but the tail is clearly CH
    expect(deriveAccountCountry("Avenida de la Paz, 8000 Zurich, CH")).toBe("CH");
  });

  it("ignores punctuation", () => {
    expect(deriveAccountCountry("10, Piazza San Marco. Venezia (IT).")).toBe("IT");
  });
});

describe("deriveOnboardingStatus", () => {
  it("returns completed when both charges and payouts are enabled", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: true,
        payoutsEnabled: true,
        detailsSubmitted: true,
      })
    ).toBe("completed");
  });

  it("returns pending before the host submits details", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: false,
      })
    ).toBe("pending");
  });

  it("returns requires_action when details are submitted but charges still disabled", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: true,
      })
    ).toBe("requires_action");
  });

  it("returns requires_action when requirements.currently_due is non-empty", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: true,
        currentlyDue: ["external_account"],
      })
    ).toBe("requires_action");
  });

  it("returns restricted when disabled_reason starts with rejected", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: true,
        disabledReason: "rejected.fraud",
      })
    ).toBe("restricted");
  });

  it("returns restricted when disabled_reason is listed (sanctions screening)", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: true,
        disabledReason: "listed",
      })
    ).toBe("restricted");
  });

  it("returns requires_action for non-terminal disabled_reasons like requirements.past_due", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: true,
        disabledReason: "requirements.past_due",
        pastDue: ["legal_entity.verification.document"],
      })
    ).toBe("requires_action");
  });

  it("does NOT return completed when only charges are enabled (partial onboarding)", () => {
    expect(
      deriveOnboardingStatus({
        chargesEnabled: true,
        payoutsEnabled: false,
        detailsSubmitted: true,
      })
    ).toBe("requires_action");
  });
});
