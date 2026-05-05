import { generateText } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import type { SupabaseClient } from "@supabase/supabase-js";

const MODEL = anthropic("claude-haiku-4-5-20251001");

export const SUPPORTED_LOCALES = ["en", "it", "de", "fr"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  it: "Italian",
  de: "German",
  fr: "French",
};

const NAME_TO_LOCALE: Record<string, Locale> = {
  english: "en",
  italian: "it",
  german: "de",
  french: "fr",
};

export function isLocale(value: string | null | undefined): value is Locale {
  return !!value && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function localeToName(locale: string): string {
  return isLocale(locale) ? LOCALE_NAMES[locale] : "English";
}

export function nameToLocale(name: string): Locale | null {
  return NAME_TO_LOCALE[name.toLowerCase().trim()] ?? null;
}

export async function detectLanguage(text: string): Promise<Locale> {
  if (!text || text.trim().length < 2) return "en";
  try {
    const { text: result } = await generateText({
      model: MODEL,
      prompt: `What language is this text written in? Reply with ONLY one word: "English", "Italian", "German", or "French". If the text is too short or ambiguous, reply "English".

Text: ${text}`,
    });
    return nameToLocale(result) ?? "en";
  } catch {
    return "en";
  }
}

export async function translateText(text: string, target: Locale): Promise<string | null> {
  if (!text || text.trim().length === 0) return null;
  try {
    const targetName = LOCALE_NAMES[target];
    const { text: result } = await generateText({
      model: MODEL,
      prompt: `Translate the following message to ${targetName}. Return ONLY the translated text, nothing else. Do not add quotes, explanations, or notes.

Text:
${text}`,
    });
    return result.trim();
  } catch {
    return null;
  }
}

type MessageRow = {
  id: string;
  content: string;
  detected_lang: string | null;
  translations: Record<string, string> | null;
};

/**
 * For each message: ensure detected_lang is populated, and ensure a translation
 * exists for the viewer's locale (if different from the detected language).
 * Persists changes back to the DB so we only call Claude once per (message, locale).
 *
 * Mutates the message rows in-place to reflect the final state.
 */
export async function ensureTranslationsForLocale(
  supabase: SupabaseClient,
  messages: MessageRow[],
  viewerLocale: Locale
): Promise<void> {
  await Promise.all(
    messages.map(async (msg) => {
      let detected = isLocale(msg.detected_lang) ? msg.detected_lang : null;
      const translations: Record<string, string> = { ...(msg.translations ?? {}) };
      let dirty = false;

      if (!detected) {
        detected = await detectLanguage(msg.content);
        dirty = true;
      }

      if (detected !== viewerLocale && !translations[viewerLocale]) {
        const translated = await translateText(msg.content, viewerLocale);
        if (translated) {
          translations[viewerLocale] = translated;
          dirty = true;
        }
      }

      msg.detected_lang = detected;
      msg.translations = translations;

      if (dirty) {
        await supabase
          .from("messages")
          .update({ detected_lang: detected, translations })
          .eq("id", msg.id);
      }
    })
  );
}
