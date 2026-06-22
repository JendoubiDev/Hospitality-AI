"use client";

import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from "react";
import { t as translate, type Locale, type TranslationKey } from "./translations";

type I18nContextType = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextType>({
  locale: "en",
  setLocale: () => {},
  t: (key) => key,
});

const SUPPORTED_LOCALES: readonly Locale[] = ["en", "it", "de", "fr"] as const;

// Map a full BCP-47 / navigator.language tag (e.g. "it-IT", "de-CH",
// "fr-CA") down to the language subtag we actually support. Returns null
// when the language isn't in our 4-locale set so callers can fall through
// to the "en" default.
function detectBrowserLocale(): Locale | null {
  if (typeof navigator === "undefined") return null;
  const tags: string[] = [];
  if (Array.isArray(navigator.languages)) tags.push(...navigator.languages);
  if (navigator.language) tags.push(navigator.language);
  for (const tag of tags) {
    const lang = tag.toLowerCase().split("-")[0];
    if ((SUPPORTED_LOCALES as readonly string[]).includes(lang)) {
      return lang as Locale;
    }
  }
  return null;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window !== "undefined") {
      // 1) Explicit user choice persists across sessions.
      const saved = localStorage.getItem("locale") as Locale | null;
      if (saved && (SUPPORTED_LOCALES as readonly string[]).includes(saved)) {
        return saved;
      }
      // 2) First-visit fallback: match browser language so an Italian
      //    visitor lands on /setup in Italian without manual switching.
      const detected = detectBrowserLocale();
      if (detected) return detected;
    }
    return "en";
  });

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    localStorage.setItem("locale", newLocale);
  }, []);

  // P-H4: memoize t + the context value so consumers don't re-render on every
  // ancestor state change (scope switches, data loads fire constantly in the
  // manager dashboard). t was a fresh reference each render → cascading rerenders.
  // Keeps the params arg added on main (unit-lexicon {{key}} interpolation).
  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => translate(key, locale, params),
    [locale]
  );
  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
