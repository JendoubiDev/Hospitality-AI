import { describe, it, expect } from "vitest";
import { computeLateCheckinFee, validateTiers } from "../types/late-checkin";

describe("computeLateCheckinFee", () => {
  const tiers = [
    { from: "00:00", to: "20:00", fee: 10 },
    { from: "20:00", to: "22:00", fee: 20 },
    { from: "22:00", to: "23:00", fee: 50 },
  ];

  it("matches first tier", () => expect(computeLateCheckinFee(tiers, "18:00")).toBe(10));
  it("matches second tier on boundary", () => expect(computeLateCheckinFee(tiers, "20:00")).toBe(20));
  it("matches third tier", () => expect(computeLateCheckinFee(tiers, "22:30")).toBe(50));
  it("returns null after last tier", () => expect(computeLateCheckinFee(tiers, "23:00")).toBeNull());
  it("returns null for empty tiers", () => expect(computeLateCheckinFee([], "18:00")).toBeNull());
});

describe("validateTiers", () => {
  it("accepts valid tiers", () => {
    expect(validateTiers([{ from: "20:00", to: "22:00", fee: 20 }])).toBeNull();
  });
  it("accepts empty tiers", () => {
    expect(validateTiers([])).toBeNull();
  });
  it("rejects bad time format", () => {
    expect(validateTiers([{ from: "8:00", to: "22:00", fee: 10 }])).not.toBeNull();
  });
  it("rejects from >= to", () => {
    expect(validateTiers([{ from: "22:00", to: "20:00", fee: 10 }])).not.toBeNull();
  });
  it("rejects overlapping tiers", () => {
    expect(validateTiers([
      { from: "20:00", to: "22:00", fee: 20 },
      { from: "21:00", to: "23:00", fee: 30 },
    ])).not.toBeNull();
  });
  it("rejects negative fee", () => {
    expect(validateTiers([{ from: "20:00", to: "22:00", fee: -5 }])).not.toBeNull();
  });
  it("accepts adjacent tiers (non-overlapping)", () => {
    expect(validateTiers([
      { from: "18:00", to: "20:00", fee: 10 },
      { from: "20:00", to: "22:00", fee: 20 },
    ])).toBeNull();
  });
  it("rejects hour > 23", () => {
    expect(validateTiers([{ from: "24:00", to: "25:00", fee: 10 }])).not.toBeNull();
  });
});
