import { describe, expect, it } from "vitest";

import {
  normalizeAuthLocale,
  mapSupabaseActionType,
  AUTH_COPY,
  SUPPORTED_AUTH_LOCALES,
} from "../auth-locales";
import { renderAuthEmail } from "../auth-template";

describe("normalizeAuthLocale", () => {
  it("returns en for unknown / null / empty input", () => {
    expect(normalizeAuthLocale(null)).toBe("en");
    expect(normalizeAuthLocale(undefined)).toBe("en");
    expect(normalizeAuthLocale("")).toBe("en");
    expect(normalizeAuthLocale("xx")).toBe("en");
    expect(normalizeAuthLocale("klingon")).toBe("en");
  });

  it("strips region suffix and lowercases", () => {
    expect(normalizeAuthLocale("IT-IT")).toBe("it");
    expect(normalizeAuthLocale("de-CH")).toBe("de");
    expect(normalizeAuthLocale("fr-BE")).toBe("fr");
  });

  it("accepts all 4 supported locales", () => {
    for (const lc of SUPPORTED_AUTH_LOCALES) {
      expect(normalizeAuthLocale(lc)).toBe(lc);
    }
  });
});

describe("mapSupabaseActionType", () => {
  it("maps known action types", () => {
    expect(mapSupabaseActionType("signup")).toBe("signup");
    expect(mapSupabaseActionType("magiclink")).toBe("magiclink");
    expect(mapSupabaseActionType("recovery")).toBe("recovery");
    expect(mapSupabaseActionType("email_change")).toBe("email_change");
    expect(mapSupabaseActionType("email_change_current")).toBe("email_change");
    expect(mapSupabaseActionType("email_change_new")).toBe("email_change");
  });

  it("defaults unknown action types to magiclink", () => {
    expect(mapSupabaseActionType("future_unknown_type")).toBe("magiclink");
  });
});

describe("renderAuthEmail", () => {
  it("substitutes token into subject and body", () => {
    const { subject, html } = renderAuthEmail({
      type: "magiclink",
      locale: "it",
      token: "384917",
    });
    expect(subject).toBe("Il tuo codice Bedly: 384917");
    expect(html).toContain("384917");
    expect(html).toContain("Il tuo codice di accesso");
    expect(html).toContain('lang="it"');
  });

  it("falls back to en for unsupported locale", () => {
    const { subject, locale } = renderAuthEmail({
      type: "magiclink",
      locale: "zh",
      token: "111111",
    });
    expect(locale).toBe("en");
    expect(subject).toBe("Your Bedly code: 111111");
  });

  it("escapes HTML in the token to defeat injection (defense in depth)", () => {
    const { html } = renderAuthEmail({
      type: "magiclink",
      locale: "en",
      token: "<script>alert(1)</script>",
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("renders all 4 email types in all 4 locales without throwing", () => {
    const types = ["magiclink", "signup", "recovery", "email_change"] as const;
    for (const type of types) {
      for (const locale of SUPPORTED_AUTH_LOCALES) {
        const out = renderAuthEmail({ type, locale, token: "123456" });
        expect(out.subject).toBeTruthy();
        expect(out.html).toContain("123456");
        // The translation table must have copy for every (type, locale) cell
        expect(AUTH_COPY[type][locale].heading).toBeTruthy();
      }
    }
  });
});
