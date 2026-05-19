"use client";

import { useEffect, useState } from "react";
import { type Locale } from "@/lib/i18n/translations";
import { useWidgetData } from "./WidgetDataProvider";

const SUPPORTED_LOCALES: readonly Locale[] = ["en", "it", "de", "fr"] as const;

function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(v);
}

/**
 * Normalize a BCP-47 / navigator.language style tag down to the language
 * subtag we support. Returns null when the language isn't in the 4-locale
 * set so callers can fall through. Examples:
 *   "en-US" → "en"
 *   "it-IT" → "it"
 *   "es"    → null
 */
function normalize(tag: unknown): Locale | null {
  if (typeof tag !== "string" || tag.length === 0) return null;
  const lang = tag.toLowerCase().split("-")[0];
  return isLocale(lang) ? lang : null;
}

export interface ResolveWidgetLocaleInput {
  urlLang?: unknown;
  savedLang?: unknown;
  propertyLang?: unknown;
  browserLang?: unknown;
}

/**
 * Resolve the widget's locale from the 4-step fallback chain.
 *
 *   1. URL query (?lang=it) — explicit share link wins.
 *   2. localStorage (a returning visitor's last manual choice).
 *   3. property.default_language — the host's preferred guest language.
 *   4. navigator.language — browser hint, normalized to a 2-char subtag.
 *   5. "en" — final fallback.
 *
 * Pure: no DOM, no React. Each input is normalized independently; an
 * invalid value at one step skips to the next without crashing.
 */
export function resolveWidgetLocale(input: ResolveWidgetLocaleInput = {}): Locale {
  const url = normalize(input.urlLang);
  if (url) return url;
  const saved = normalize(input.savedLang);
  if (saved) return saved;
  const property = normalize(input.propertyLang);
  if (property) return property;
  const browser = normalize(input.browserLang);
  if (browser) return browser;
  return "en";
}

function readUrlLang(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return new URLSearchParams(window.location.search).get("lang");
  } catch {
    return null;
  }
}

function readSavedLang(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem("locale");
  } catch {
    return null;
  }
}

function readBrowserLang(): string | null {
  if (typeof navigator === "undefined") return null;
  if (Array.isArray(navigator.languages)) {
    for (const tag of navigator.languages) {
      if (normalize(tag)) return tag;
    }
  }
  return navigator.language ?? null;
}

/**
 * React hook that resolves the widget locale via {@link resolveWidgetLocale}.
 *
 * Reads URL ?lang, localStorage "locale", property.default_language (from
 * WidgetDataProvider context), and navigator.language. SSR-safe: returns
 * "en" on the server, then re-resolves on the client after mount.
 *
 * Note: this hook only RESOLVES the locale; the LanguageSwitcher and
 * I18nProvider still own the persistence path (localStorage.setItem on
 * manual switch). The widget reads from localStorage, but doesn't write.
 */
export function useWidgetLocale(): Locale {
  const data = useWidgetData();
  const propertyLang = data?.propertyLocale ?? null;

  const compute = (): Locale =>
    resolveWidgetLocale({
      urlLang: readUrlLang(),
      savedLang: readSavedLang(),
      propertyLang,
      browserLang: readBrowserLang(),
    });

  // First render is SSR-safe: skip browser sources on the server. The
  // client effect below re-resolves once the provider has hydrated, which
  // is when navigator/localStorage/property data are all reachable.
  const [locale, setLocale] = useState<Locale>(() => {
    if (typeof window === "undefined") {
      return resolveWidgetLocale({ propertyLang });
    }
    return compute();
  });

  // Re-resolve whenever the property's default language arrives (it loads
  // asynchronously via WidgetDataProvider) so a host-set default kicks in
  // for first-time visitors who have no URL/localStorage hint.
  useEffect(() => {
    setLocale(compute());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyLang]);

  return locale;
}
