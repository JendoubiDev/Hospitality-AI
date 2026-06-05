import type { Locale } from "@/lib/i18n/translations";
import { STAY_TERMS, STAY_TERMS_LABELS } from "./templates";

const LOCALES: Locale[] = ["en", "it", "de", "fr"];

export interface ComposeTermsInput {
  locale: Locale;
  /** property.settings.houseRules */
  houseRules?: string | null;
  /** pre-rendered cancellation summary (e.g. describePolicy(...).join(" · ")) */
  cancellationText?: string | null;
  /** property.settings.agreement_template — replaces the standard clause block */
  override?: string | null;
}

/**
 * Build the localized "Termini del soggiorno" text the guest accepts and that
 * we snapshot at acceptance time. Pure — safe to import on client and server.
 */
export function composeStayTerms(input: ComposeTermsInput): string {
  const locale: Locale = LOCALES.includes(input.locale) ? input.locale : "en";
  const labels = STAY_TERMS_LABELS[locale];
  const base = input.override && input.override.trim() ? input.override.trim() : STAY_TERMS[locale];
  const sections: string[] = [base];
  if (input.houseRules && input.houseRules.trim()) {
    sections.push(`${labels.houseRules}\n${input.houseRules.trim()}`);
  }
  if (input.cancellationText && input.cancellationText.trim()) {
    sections.push(`${labels.cancellation}\n${input.cancellationText.trim()}`);
  }
  return sections.join("\n\n");
}
