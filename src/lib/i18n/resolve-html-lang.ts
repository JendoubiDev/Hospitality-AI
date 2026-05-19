// Audit fix M1-003 (WCAG 3.1.1 Language of Page, Level A).
//
// The root <html lang> attribute drives how screen readers pronounce page
// content. Marketing surfaces (bedly.io/, /pricing, /about, …) render
// English copy and stay lang="en". The Manager dashboard renders the
// authenticated host's chosen language (Italian for our pilot hosts), so
// /manager/* must declare the matching lang or VoiceOver / TalkBack apply
// English phonetics to Italian/DE/FR text.
//
// This module is intentionally framework-free so it can be unit tested
// without booting next/font or the React tree.

export type SupportedLang = "en" | "it" | "de" | "fr";

const SUPPORTED: ReadonlySet<SupportedLang> = new Set(["en", "it", "de", "fr"]);

export function isSupportedLang(value: unknown): value is SupportedLang {
  return typeof value === "string" && SUPPORTED.has(value as SupportedLang);
}

export function resolveHtmlLang(opts: {
  pathname: string;
  userLanguage: SupportedLang | undefined;
}): SupportedLang {
  if (opts.pathname.startsWith("/manager")) {
    return opts.userLanguage ?? "en";
  }
  return "en";
}
