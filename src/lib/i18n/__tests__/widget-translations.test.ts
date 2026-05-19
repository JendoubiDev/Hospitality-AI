/**
 * Locale-isolation contract for the booking widget translation dictionary.
 *
 * Closes audit finding G1-001 (Sev1): the public booking widget at
 * /book/[propertyId] was shipping mixed English+Italian strings to paying
 * guests in the same dialog. Even with all call sites routed through the
 * widget i18n layer, a single missing key in (say) the Italian column
 * silently falls back to English at runtime — which is precisely the
 * failure mode the audit caught.
 *
 * This suite enforces two invariants on every `widget.*` key in
 * `src/lib/i18n/translations.ts`:
 *
 *   1. KEY PARITY — every locale (en, it, de, fr) defines a value for the
 *      key. No missing translations.
 *   2. NO ENGLISH LEAKS — non-English locales must not contain English
 *      fingerprints ("Select dates", "Sunday", "Step N of N", etc.).
 *      Catches accidental paste-of-EN-into-IT-slot mistakes.
 *
 * Pure-function style — no React rendering. Mirrors the existing
 * BookingWidget.test.tsx approach.
 */
import { describe, expect, it } from "vitest";
import translations, { type Locale } from "../translations";

const LOCALES: Locale[] = ["en", "it", "de", "fr"];

// Fingerprints that should never appear in a non-English locale slot.
// These are case-sensitive substrings from the audit evidence + obvious
// widget surface text. Grow as new leaks are discovered.
const ENGLISH_FINGERPRINTS = [
  "Select dates",
  "Select your dates",
  "Choose a room",
  "Choose your room",
  "Add extras",
  "Your details",
  "Review & Pay",
  "Confirmed!",
  "Step 1 of",
  "Step 2 of",
  "Step 3 of",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Decrease Adulti",
  "Decrease Bambini",
  "Increase Adulti",
  "Increase Bambini",
  "Fully booked",
  "fully booked",
] as const;

// Tokens that are intentionally identical across locales (loan-words,
// brand names, technical terms). Skip the English-leak check for keys
// whose value EQUALS one of these, since they should match the en value
// verbatim.
const INTENTIONAL_LOAN_WORDS = new Set([
  "Check-in",
  "Check-out",
  "WhatsApp",
  "Email",
  "Password",
  "WiFi",
  "Wi-Fi",
]);

describe("widget translation dictionary", () => {
  // All keys under the `widget.*` namespace — the booking widget surface.
  const widgetKeys = (Object.keys(translations) as Array<keyof typeof translations>).filter(
    (k) => typeof k === "string" && k.startsWith("widget."),
  );

  it("has at least 60 widget keys (sanity check that the namespace exists)", () => {
    expect(widgetKeys.length).toBeGreaterThanOrEqual(60);
  });

  describe("key parity across locales", () => {
    for (const locale of LOCALES) {
      it(`${locale} defines every widget.* key`, () => {
        const missing: string[] = [];
        for (const key of widgetKeys) {
          const entry = translations[key] as Record<Locale, string>;
          const value = entry[locale];
          if (typeof value !== "string" || value.length === 0) {
            missing.push(key);
          }
        }
        expect(missing).toEqual([]);
      });
    }
  });

  describe("no English leaks into non-English locales", () => {
    for (const locale of LOCALES) {
      if (locale === "en") continue;
      it(`${locale} dictionary contains no untranslated English fingerprints`, () => {
        const leaks: Array<{ key: string; value: string; fingerprint: string }> = [];
        for (const key of widgetKeys) {
          const entry = translations[key] as Record<Locale, string>;
          const value = entry[locale];
          if (INTENTIONAL_LOAN_WORDS.has(value)) continue;
          for (const fp of ENGLISH_FINGERPRINTS) {
            if (value.includes(fp)) {
              leaks.push({ key, value, fingerprint: fp });
            }
          }
        }
        expect(leaks).toEqual([]);
      });
    }
  });

  describe("widget.progress.stepIndicator + step labels exist (audit G1-001)", () => {
    // These keys MUST exist after the fix — they replace the hardcoded
    // "Step X of Y" / "Dates" / "Room" / etc. strings from the audit.
    const requiredKeys = [
      "widget.progress.stepIndicator",
      "widget.progress.step.dates",
      "widget.progress.step.rooms",
      "widget.progress.step.extras",
      "widget.progress.step.arrivalTime",
      "widget.progress.step.guestInfo",
      "widget.progress.step.guestList",
      "widget.progress.step.review",
      "widget.dialog.dates",
      "widget.dialog.rooms",
      "widget.dialog.extras",
      "widget.dialog.arrivalTime",
      "widget.dialog.guestInfo",
      "widget.dialog.review",
      "widget.dialog.confirmation",
      "widget.dialog.description",
      "widget.common.close",
      "widget.common.fullyBooked",
      "widget.guests.decreaseAdults",
      "widget.guests.increaseAdults",
      "widget.guests.decreaseChildren",
      "widget.guests.increaseChildren",
      "widget.guests.decreaseChildrenUnderAge",
      "widget.guests.increaseChildrenUnderAge",
    ] as const;

    for (const k of requiredKeys) {
      it(`defines ${k}`, () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((translations as any)[k]).toBeDefined();
      });
    }
  });
});
