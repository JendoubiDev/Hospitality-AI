import type Stripe from "stripe";
import type { StripeOnboardingStatus } from "@/lib/supabase/types";

// Supported Stripe Connect countries for Bedly's target markets. An Express
// account's country is frozen at creation and can't be changed later, so we
// try to derive it from the Host's property address before falling back.
//
// If the address doesn't clearly match, we use CH (Switzerland) — Bedly is
// headquartered there and this is a safe default: CHF/EUR support, SEPA
// payouts, strong KYC. Hosts who spot the wrong country mid-onboarding can
// contact support to recreate the account before they collect any payment.
const COUNTRY_TOKENS: Record<string, string> = {
  // ISO-2 codes (exact match, lowercased)
  ch: "CH", it: "IT", de: "DE", fr: "FR", at: "AT", es: "ES",
  gb: "GB", ie: "IE", nl: "NL", be: "BE", pt: "PT", lu: "LU",
  dk: "DK", se: "SE", no: "NO", fi: "FI", us: "US", ca: "CA",
  // Country names (English — we don't i18n user-entered addresses)
  switzerland: "CH", italy: "IT", germany: "DE", france: "FR",
  austria: "AT", spain: "ES",
  "united kingdom": "GB", uk: "GB", england: "GB", scotland: "GB",
  ireland: "IE", netherlands: "NL", belgium: "BE", portugal: "PT",
  luxembourg: "LU", denmark: "DK", sweden: "SE", norway: "NO",
  finland: "FI",
  "united states": "US", usa: "US", "u.s.": "US", "u.s.a.": "US",
  canada: "CA",
  // Local-language names the host is most likely to type for CH/IT/DE/FR
  schweiz: "CH", suisse: "CH", svizzera: "CH",
  italia: "IT", deutschland: "DE",
  österreich: "AT", oesterreich: "AT",
  españa: "ES",
};

const DEFAULT_COUNTRY = "CH";

/**
 * Best-effort derivation of an ISO-2 country code from a free-text address.
 * Scans whitespace-separated tokens in reverse (country is usually last),
 * stripping punctuation, and matches against the short supported list.
 * Falls back to CH when nothing matches so onboarding never blocks on
 * ambiguous input.
 */
export function deriveAccountCountry(address: string | null | undefined): string {
  if (!address) return DEFAULT_COUNTRY;

  const normalized = address.toLowerCase().replace(/[,.;:()]/g, " ");
  const tokens = normalized.split(/\s+/).filter(Boolean);

  // Scan from the end — country is almost always the tail of a postal address.
  for (let i = tokens.length - 1; i >= 0; i--) {
    const hit = COUNTRY_TOKENS[tokens[i]];
    if (hit) return hit;
  }

  // Try two-word matches for "united kingdom", "united states", etc.
  for (let i = tokens.length - 2; i >= 0; i--) {
    const pair = `${tokens[i]} ${tokens[i + 1]}`;
    const hit = COUNTRY_TOKENS[pair];
    if (hit) return hit;
  }

  return DEFAULT_COUNTRY;
}

/**
 * Map a Stripe Account object (or the subset we receive in account.updated
 * webhook events) to Bedly's five-state onboarding status enum.
 *
 * The mapping is intentionally conservative: any Stripe-imposed blocker
 * (rejected, listed, past_due requirements) becomes `restricted` or
 * `requires_action` so the dashboard surfaces it to the host. Only when
 * both charges_enabled AND payouts_enabled are true do we call it completed
 * — partial onboarding (charges-yes payouts-no) stays `requires_action` so
 * we don't silently collect money the host can't withdraw.
 */
export function deriveOnboardingStatus(params: {
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  disabledReason?: string | null;
  currentlyDue?: readonly string[];
  pastDue?: readonly string[];
}): StripeOnboardingStatus {
  const {
    chargesEnabled,
    payoutsEnabled,
    detailsSubmitted,
    disabledReason,
    currentlyDue = [],
    pastDue = [],
  } = params;

  if (chargesEnabled && payoutsEnabled) return "completed";

  // Stripe uses `rejected.*` disabled_reasons for accounts it has refused,
  // and `listed` for accounts flagged under sanctions screening. Both are
  // terminal from our POV — the host must contact Stripe support.
  if (disabledReason) {
    if (disabledReason.startsWith("rejected") || disabledReason === "listed") {
      return "restricted";
    }
  }

  if (pastDue.length > 0 || currentlyDue.length > 0 || !!disabledReason) {
    return "requires_action";
  }

  // details_submitted=false OR submitted but waiting on Stripe review.
  return detailsSubmitted ? "requires_action" : "pending";
}

/**
 * Narrow the full Stripe.Account object we get back from the SDK to the
 * shape our webhook Zod schema expects. Lets create-account reuse the same
 * status-derivation code path as the webhook.
 */
export function accountToStatusInput(account: Stripe.Account): Parameters<typeof deriveOnboardingStatus>[0] {
  return {
    chargesEnabled: account.charges_enabled ?? false,
    payoutsEnabled: account.payouts_enabled ?? false,
    detailsSubmitted: account.details_submitted ?? false,
    disabledReason: account.requirements?.disabled_reason ?? null,
    currentlyDue: account.requirements?.currently_due ?? [],
    pastDue: account.requirements?.past_due ?? [],
  };
}
