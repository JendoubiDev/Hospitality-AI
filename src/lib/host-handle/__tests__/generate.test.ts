import { describe, it, expect } from "vitest";
import { slugify, deriveBaseHandle, validateHandle, HANDLE_REGEX } from "../generate";
import { isReserved } from "../reserved";

describe("slugify", () => {
  it("converts spaces to hyphens and lowercases", () => {
    expect(slugify("Casa Galati")).toBe("casa-galati");
  });
  it("strips punctuation and collapses multiple separators", () => {
    expect(slugify("Villa Rosa & Co.!")).toBe("villa-rosa-co");
  });
  it("strips leading and trailing hyphens", () => {
    expect(slugify("--abc--")).toBe("abc");
  });
  it("caps at 30 characters", () => {
    const out = slugify("a".repeat(80));
    expect(out.length).toBeLessThanOrEqual(30);
  });
  it("strips diacritics", () => {
    expect(slugify("Pâté Café")).toBe("pate-cafe");
  });
});

describe("deriveBaseHandle", () => {
  it("prefers property name when at least 4 chars after slugifying", () => {
    expect(deriveBaseHandle({ email: "g@x.com", propertyName: "Casa Galati" })).toBe("casa-galati");
  });
  it("falls back to email local part when property name too short", () => {
    expect(deriveBaseHandle({ email: "giuseppe@bedly.io", propertyName: "ab" })).toBe("giuseppe");
  });
  it("pads short results with 'host'", () => {
    expect(deriveBaseHandle({ email: "x@y.com" })).toBe("xhost");
  });
  it("works with no property name", () => {
    expect(deriveBaseHandle({ email: "longname@bedly.io" })).toBe("longname");
  });
});

describe("validateHandle", () => {
  it("accepts valid handles", () => {
    expect(validateHandle("casa-galati")).toEqual({ valid: true });
    expect(validateHandle("abcd")).toEqual({ valid: true });
    expect(validateHandle("a-b-c-1234567890")).toEqual({ valid: true });
  });
  it("rejects too short", () => {
    expect(validateHandle("abc")).toEqual({ valid: false, reason: "too_short" });
  });
  it("rejects too long", () => {
    expect(validateHandle("a".repeat(33))).toEqual({ valid: false, reason: "too_long" });
  });
  it("rejects uppercase", () => {
    expect(validateHandle("CasaGalati")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects leading hyphen", () => {
    expect(validateHandle("-casa")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects trailing hyphen", () => {
    expect(validateHandle("casa-")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects underscores", () => {
    expect(validateHandle("casa_galati")).toEqual({ valid: false, reason: "invalid_chars" });
  });
  it("rejects reserved words", () => {
    expect(validateHandle("admin")).toEqual({ valid: false, reason: "reserved" });
    expect(validateHandle("setup")).toEqual({ valid: false, reason: "reserved" });
    expect(validateHandle("manager")).toEqual({ valid: false, reason: "reserved" });
  });
});

describe("HANDLE_REGEX", () => {
  it("matches known good handles", () => {
    expect(HANDLE_REGEX.test("casa-galati")).toBe(true);
    expect(HANDLE_REGEX.test("nadia2")).toBe(true);
  });
  it("rejects edge cases", () => {
    expect(HANDLE_REGEX.test("")).toBe(false);
    expect(HANDLE_REGEX.test("ab")).toBe(false);
    expect(HANDLE_REGEX.test("a".repeat(33))).toBe(false);
    expect(HANDLE_REGEX.test("-abc")).toBe(false);
    expect(HANDLE_REGEX.test("abc-")).toBe(false);
    expect(HANDLE_REGEX.test("ab cd")).toBe(false);
  });
});

describe("isReserved", () => {
  it("blocks Bedly route names", () => {
    expect(isReserved("admin")).toBe(true);
    expect(isReserved("api")).toBe(true);
    expect(isReserved("manager")).toBe(true);
    expect(isReserved("h")).toBe(true);
  });
  it("blocks supported locale codes", () => {
    expect(isReserved("en")).toBe(true);
    expect(isReserved("it")).toBe(true);
    expect(isReserved("de")).toBe(true);
    expect(isReserved("fr")).toBe(true);
  });
  it("is case-insensitive", () => {
    expect(isReserved("ADMIN")).toBe(true);
    expect(isReserved("Admin")).toBe(true);
  });
  it("allows unrelated handles", () => {
    expect(isReserved("casa-galati")).toBe(false);
    expect(isReserved("nadia")).toBe(false);
  });
});
