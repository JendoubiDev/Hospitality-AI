import { describe, it, expect } from "vitest";
import { computeIsMinor, validateGuestInput } from "../types";

describe("computeIsMinor", () => {
  it("treats a guest who turns 18 the day before check-in as adult", () => {
    expect(computeIsMinor("2008-05-09", "2026-05-10")).toBe(false);
  });

  it("treats a guest who turns 18 on the check-in day as adult", () => {
    expect(computeIsMinor("2008-05-10", "2026-05-10")).toBe(false);
  });

  it("treats a guest who turns 18 the day after check-in as minor", () => {
    expect(computeIsMinor("2008-05-11", "2026-05-10")).toBe(true);
  });

  it("returns false for invalid inputs (defensive)", () => {
    expect(computeIsMinor("", "2026-05-10")).toBe(false);
    expect(computeIsMinor("2008-05-10", "")).toBe(false);
    expect(computeIsMinor("not-a-date", "2026-05-10")).toBe(false);
  });
});

describe("validateGuestInput", () => {
  const valid = {
    fullName: "Mario Rossi",
    birthDate: "1990-01-15",
    nationality: "IT",
    email: "mario@example.com",
  };

  it("accepts a valid adult", () => {
    expect(validateGuestInput(valid)).toBeNull();
  });

  it("rejects an empty full name", () => {
    expect(validateGuestInput({ ...valid, fullName: "" })).toMatch(/name/i);
  });

  it("rejects a short full name", () => {
    expect(validateGuestInput({ ...valid, fullName: "M" })).toMatch(/name/i);
  });

  it("rejects a malformed birth date", () => {
    expect(validateGuestInput({ ...valid, birthDate: "1990/01/15" })).toMatch(/date/i);
    expect(validateGuestInput({ ...valid, birthDate: "1990-1-1" })).toMatch(/date/i);
  });

  it("rejects nationality not in ISO 3166-1 alpha-2", () => {
    expect(validateGuestInput({ ...valid, nationality: "ITA" })).toMatch(/nationality/i);
    expect(validateGuestInput({ ...valid, nationality: "it" })).toMatch(/nationality/i);
  });

  it("rejects malformed email when present", () => {
    expect(validateGuestInput({ ...valid, email: "not-an-email" })).toMatch(/email/i);
    expect(validateGuestInput({ ...valid, email: "no@dot" })).toMatch(/email/i);
  });

  it("accepts when email is omitted (minor case)", () => {
    expect(validateGuestInput({ ...valid, email: undefined })).toBeNull();
  });
});
