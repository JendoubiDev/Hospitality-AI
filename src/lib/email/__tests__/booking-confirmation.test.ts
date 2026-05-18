import { describe, expect, it } from "vitest";

import { T, formatDateEmail, type EmailLocale } from "../booking-confirmation";

const ALL_LOCALES: EmailLocale[] = ["en", "it", "de", "fr"];

describe("booking-confirmation translation map (T)", () => {
  it("has every key populated in every locale", () => {
    const keys = Object.keys(T) as Array<keyof typeof T>;
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      const entry = T[key];
      for (const locale of ALL_LOCALES) {
        const value = entry[locale];
        expect(value, `T.${key}[${locale}] is missing`).toBeTruthy();
        expect(typeof value, `T.${key}[${locale}] is not a string`).toBe("string");
        expect(value.length, `T.${key}[${locale}] is empty`).toBeGreaterThan(0);
      }
    }
  });

  it("uses the same set of locale keys for every entry", () => {
    const keys = Object.keys(T) as Array<keyof typeof T>;
    for (const key of keys) {
      const entryLocales = Object.keys(T[key]).sort();
      expect(entryLocales, `T.${key} has wrong locales`).toEqual([...ALL_LOCALES].sort());
    }
  });

  it("never promises smart-lock or WhatsApp delivery", () => {
    // Smart-Lock (Nuki) and WhatsApp Business are scope-cut pre-launch
    // (CLAUDE.md). The email must not promise either integration.
    const haystack = JSON.stringify(T).toLowerCase();
    expect(haystack).not.toContain("smart lock");
    expect(haystack).not.toContain("smartlock");
    expect(haystack).not.toContain("whatsapp");
  });

  it("has distinct copy for self vs concierge middle bullet", () => {
    for (const locale of ALL_LOCALES) {
      expect(T.bulletAccessCodeSelf[locale]).not.toBe(T.bulletConciergeWelcome[locale]);
    }
  });
});

describe("formatDateEmail", () => {
  it("renders the date in the locale-specific BCP47 format", () => {
    // We don't pin the exact Intl output (it varies by ICU version) — just
    // verify each locale renders SOMETHING non-empty and different from the
    // others where the language actually changes month/weekday spelling.
    const dateStr = "2026-06-15";
    const outputs = ALL_LOCALES.map((lc) => formatDateEmail(dateStr, lc));
    for (const out of outputs) {
      expect(out).toBeTruthy();
      expect(out.length).toBeGreaterThan(0);
    }
    // Italian and German render different weekday/month names than English.
    const en = formatDateEmail(dateStr, "en");
    const it = formatDateEmail(dateStr, "it");
    const de = formatDateEmail(dateStr, "de");
    expect(it).not.toBe(en);
    expect(de).not.toBe(en);
  });

  it("defaults to en when no locale is supplied", () => {
    expect(formatDateEmail("2026-06-15")).toBe(formatDateEmail("2026-06-15", "en"));
  });
});
