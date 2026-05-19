import { describe, expect, it } from "vitest";
import { resolveWidgetLocale } from "../use-widget-locale";

describe("resolveWidgetLocale", () => {
  describe("URL ?lang takes priority", () => {
    it('returns "it" from urlLang alone', () => {
      expect(resolveWidgetLocale({ urlLang: "it" })).toBe("it");
    });

    it("URL wins over a saved localStorage value", () => {
      expect(resolveWidgetLocale({ urlLang: "de", savedLang: "fr" })).toBe("de");
    });

    it("URL wins over property default and browser", () => {
      expect(
        resolveWidgetLocale({
          urlLang: "fr",
          savedLang: "en",
          propertyLang: "it",
          browserLang: "de-DE",
        }),
      ).toBe("fr");
    });
  });

  describe("localStorage is step 2", () => {
    it("uses saved value when URL is missing", () => {
      expect(resolveWidgetLocale({ savedLang: "it" })).toBe("it");
    });

    it("saved wins over property and browser", () => {
      expect(
        resolveWidgetLocale({ savedLang: "fr", propertyLang: "it", browserLang: "de" }),
      ).toBe("fr");
    });
  });

  describe("property default is step 3", () => {
    it("uses propertyLang when URL and saved are missing", () => {
      expect(resolveWidgetLocale({ propertyLang: "it" })).toBe("it");
    });

    it("property wins over browser", () => {
      expect(resolveWidgetLocale({ propertyLang: "de", browserLang: "fr-FR" })).toBe("de");
    });
  });

  describe("browser language is step 4", () => {
    it("uses browser when all else is missing", () => {
      expect(resolveWidgetLocale({ browserLang: "it-IT" })).toBe("it");
    });

    it("normalizes en-US to en", () => {
      expect(resolveWidgetLocale({ browserLang: "en-US" })).toBe("en");
    });

    it("normalizes it-IT to it", () => {
      expect(resolveWidgetLocale({ browserLang: "it-IT" })).toBe("it");
    });

    it("normalizes de-CH to de", () => {
      expect(resolveWidgetLocale({ browserLang: "de-CH" })).toBe("de");
    });

    it("normalizes fr-CA to fr", () => {
      expect(resolveWidgetLocale({ browserLang: "fr-CA" })).toBe("fr");
    });
  });

  describe('fallback to "en"', () => {
    it("returns en when every input is missing", () => {
      expect(resolveWidgetLocale()).toBe("en");
    });

    it("returns en when every input is empty/null/undefined", () => {
      expect(
        resolveWidgetLocale({
          urlLang: null,
          savedLang: null,
          propertyLang: null,
          browserLang: null,
        }),
      ).toBe("en");
    });
  });

  describe("invalid values at any step skip to next", () => {
    it('skips unsupported URL lang "es" and falls through to saved', () => {
      expect(resolveWidgetLocale({ urlLang: "es", savedLang: "it" })).toBe("it");
    });

    it("skips garbage URL lang and falls through to property", () => {
      expect(
        resolveWidgetLocale({ urlLang: "<script>", propertyLang: "fr" }),
      ).toBe("fr");
    });

    it("skips empty-string saved and falls through to browser", () => {
      expect(resolveWidgetLocale({ savedLang: "", browserLang: "de-DE" })).toBe("de");
    });

    it('skips unsupported browser "es-ES" and falls through to en', () => {
      expect(resolveWidgetLocale({ browserLang: "es-ES" })).toBe("en");
    });

    it("skips non-string saved value", () => {
      expect(resolveWidgetLocale({ savedLang: 42 as unknown, browserLang: "it" })).toBe(
        "it",
      );
    });

    it("skips non-string property value", () => {
      expect(
        resolveWidgetLocale({ propertyLang: {} as unknown, browserLang: "fr-FR" }),
      ).toBe("fr");
    });

    it('skips uppercase "IT" gracefully (normalization is case-insensitive)', () => {
      expect(resolveWidgetLocale({ urlLang: "IT" })).toBe("it");
    });
  });

  describe("full chain integration", () => {
    it("Italian guest on bedly.io/book/[id]?lang=it gets Italian", () => {
      expect(
        resolveWidgetLocale({
          urlLang: "it",
          savedLang: null,
          propertyLang: "en",
          browserLang: "en-US",
        }),
      ).toBe("it");
    });

    it("first-time Italian guest at an Italian B&B (no URL, no saved) gets Italian via property default", () => {
      expect(
        resolveWidgetLocale({
          urlLang: null,
          savedLang: null,
          propertyLang: "it",
          browserLang: "en-US",
        }),
      ).toBe("it");
    });

    it("first-time guest with Italian browser at a property with no default gets Italian via browser", () => {
      expect(
        resolveWidgetLocale({
          urlLang: null,
          savedLang: null,
          propertyLang: null,
          browserLang: "it-IT",
        }),
      ).toBe("it");
    });

    it("returning visitor who picked French keeps French even though property default is English", () => {
      expect(
        resolveWidgetLocale({
          urlLang: null,
          savedLang: "fr",
          propertyLang: "en",
          browserLang: "de-DE",
        }),
      ).toBe("fr");
    });
  });
});
