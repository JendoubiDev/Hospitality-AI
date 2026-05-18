import { describe, expect, it } from "vitest";
import { resolveHtmlLang } from "@/lib/i18n/resolve-html-lang";

// Pure-function tests for the WCAG 3.1.1 fix (audit M1-003).
// Manager-side UI is rendered in the user's chosen language (Italian by
// default for our pilot hosts), but the root layout was hardcoding
// <html lang="en">. resolveHtmlLang picks the right lang per route:
//   - /manager/* → user's stored locale (fallback "en")
//   - everything else (marketing, /book, /stay, /guide, etc.) → "en"
//     because those surfaces are currently English-only in the rendered
//     HTML.
describe("resolveHtmlLang", () => {
  it("uses the authenticated user's language on /manager routes (it)", () => {
    expect(
      resolveHtmlLang({ pathname: "/manager/home", userLanguage: "it" }),
    ).toBe("it");
  });

  it("uses the authenticated user's language on /manager routes (de)", () => {
    expect(
      resolveHtmlLang({ pathname: "/manager/bookings", userLanguage: "de" }),
    ).toBe("de");
  });

  it("keeps marketing routes English even when the user prefers it", () => {
    expect(
      resolveHtmlLang({ pathname: "/pricing", userLanguage: "it" }),
    ).toBe("en");
  });

  it("falls back to English on /manager when no user language is set", () => {
    expect(
      resolveHtmlLang({ pathname: "/manager/home", userLanguage: undefined }),
    ).toBe("en");
  });
});
