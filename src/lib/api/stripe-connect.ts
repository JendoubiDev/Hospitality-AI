import { z } from "zod";
import {
  createConnectAccountSchema,
  getOnboardingLinkSchema,
} from "@/lib/validations";
import type {
  CreateConnectAccountResponse,
  GetOnboardingLinkResponse,
  StripeAccountSummary,
} from "@/lib/supabase/types";

/**
 * Real client for the Stripe Connect Express endpoints. Mirrors the
 * signature of `src/lib/mocks/stripe-connect.ts` so the FE's integration
 * PR is a pure find/replace of the import path — no call-site changes.
 */

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === "string" ? data.error : `Request failed with ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function createConnectAccount(
  params: z.infer<typeof createConnectAccountSchema>
): Promise<CreateConnectAccountResponse> {
  return postJson("/api/stripe/connect/create-account", params);
}

export async function getOnboardingLink(
  params: z.infer<typeof getOnboardingLinkSchema>
): Promise<GetOnboardingLinkResponse> {
  return postJson("/api/stripe/connect/onboarding-link", params);
}

export async function getAccountSummary(propertyId: string): Promise<StripeAccountSummary> {
  if (!propertyId) throw new Error("propertyId required");
  // Reads go through the existing /api/property endpoint once BE extends
  // its SELECT to include the four stripe_* columns. Until that lands the
  // FE should keep importing the mock's getAccountSummary — this function
  // is a placeholder so the import surface matches.
  const res = await fetch(`/api/property`, { credentials: "include" });
  const data = await res.json();
  return {
    accountId: (data.stripe_account_id as string | null) ?? null,
    onboardingStatus: data.stripe_onboarding_status ?? "not_started",
    chargesEnabled: data.stripe_charges_enabled ?? false,
    payoutsEnabled: data.stripe_payouts_enabled ?? false,
  };
}
